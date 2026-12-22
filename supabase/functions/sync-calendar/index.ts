import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const DEFAULT_ALLOWED_ORIGINS = [
  "https://slate-rho-teal.vercel.app",
  "http://localhost:1420",
  "http://127.0.0.1:1420",
  "http://tauri.localhost",
  "tauri://localhost",
];

function getCorsHeaders(req: Request) {
  const extra = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": allowed.has(origin) ? origin : DEFAULT_ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function makeJson(req: Request) {
  const headers = getCorsHeaders(req);
  return (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    });
}

const MAX_ICS_BYTES = 5 * 1024 * 1024;

function isPrivateIp(ip: string): boolean {
  const lower = ip.toLowerCase().replace(/^\[|\]$/g, "");
  // IPv6 loopback, unspecified, unique-local, link-local, mapped IPv4
  if (lower.includes(":")) {
    if (lower === "::1" || lower === "::" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) {
      return true;
    }
    const mapped = lower.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    return false;
  }
  const parts = lower.split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p))) return true;
  const [a, b] = parts.map(Number);
  if (parts.some((p) => Number(p) > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true; // multicast / reserved
  return false;
}

async function isSafeHttpsCalendarUrl(raw: string): Promise<boolean> {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return false;
    if (url.port && url.port !== "443") return false;
    if (url.username || url.password) return false;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".localhost") ||
      /^\d+$/.test(host) ||
      /^0x[0-9a-f]+$/i.test(host)
    ) {
      return false;
    }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) {
      return !isPrivateIp(host);
    }
    // Check DNS resolution when supported by runtime to mitigate DNS rebinding to private IPs.
    try {
      const aRecords = await Deno.resolveDns(host, "A").catch(() => [] as string[]);
      const aaaaRecords = await Deno.resolveDns(host, "AAAA").catch(() => [] as string[]);
      const all = [...aRecords, ...aaaaRecords];
      if (all.length === 0) return false;
      if (all.some(isPrivateIp)) return false;
    } catch {
      // Fallback: disallow if DNS check fails in a strict environment
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function safeFetchIcs(url: string): Promise<{ ok: true; text: string } | { ok: false; status?: number }> {
  let current = url;
  for (let hop = 0; hop < 4; hop++) {
    if (!(await isSafeHttpsCalendarUrl(current))) return { ok: false };
    const res = await fetch(current, {
      headers: { "User-Agent": "SlateCalendarSync/1.0" },
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return { ok: false, status: res.status };
      current = new URL(loc, current).toString();
      continue;
    }
    if (!res.ok) return { ok: false, status: res.status };
    const len = Number(res.headers.get("content-length") ?? "0");
    if (Number.isFinite(len) && len > MAX_ICS_BYTES) return { ok: false, status: 413 };
    if (!res.body) return { ok: true, text: await res.text() };
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_ICS_BYTES) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return { ok: true, text: new TextDecoder().decode(merged) };
  }
  return { ok: false };
}

interface ParsedEvent {
  uid: string;
  title: string;
  startAt: string;
  endAt: string;
  isAllDay: boolean;
  status: string;
  localDate: string;
}

function unfoldIcs(text: string): string {
  return text.replace(/\r?\n[ \t]/g, "");
}

function parseIcsDate(value: string): { iso: string; localDate: string; isAllDay: boolean } | null {
  const clean = value.trim();
  // All-day: YYYYMMDD
  if (/^\d{8}$/.test(clean)) {
    const y = clean.slice(0, 4);
    const m = clean.slice(4, 6);
    const d = clean.slice(6, 8);
    return {
      iso: `${y}-${m}-${d}T00:00:00.000Z`,
      localDate: `${y}-${m}-${d}`,
      isAllDay: true,
    };
  }
  // Date-time: YYYYMMDDTHHMMSSZ or floating YYYYMMDDTHHMMSS
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!match) return null;
  const [, y, m, d, hh, mm, ss, z] = match;
  const iso = `${y}-${m}-${d}T${hh}:${mm}:${ss}${z || "Z"}`;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return {
    iso: dt.toISOString(),
    localDate: `${y}-${m}-${d}`,
    isAllDay: false,
  };
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/g, " ")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

function parseIcsEvents(icsText: string): ParsedEvent[] {
  const unfolded = unfoldIcs(icsText);
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1);
  const events: ParsedEvent[] = [];

  const nowMs = Date.now();
  const minMs = nowMs - 30 * 24 * 60 * 60 * 1000; // past 30 days
  const maxMs = nowMs + 120 * 24 * 60 * 60 * 1000; // next 120 days

  for (const block of blocks) {
    const endIdx = block.indexOf("END:VEVENT");
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const lines = body.split(/\r?\n/);

    let uid = "";
    let summary = "Calendar event";
    let dtStartRaw = "";
    let dtEndRaw = "";
    let status = "confirmed";

    for (const line of lines) {
      const colonIdx = line.indexOf(":");
      if (colonIdx < 0) continue;
      const key = line.slice(0, colonIdx).split(";")[0].toUpperCase();
      const val = line.slice(colonIdx + 1);

      if (key === "UID") uid = val.trim();
      else if (key === "SUMMARY") summary = unescapeIcsText(val) || "Calendar event";
      else if (key === "DTSTART") dtStartRaw = val.trim();
      else if (key === "DTEND") dtEndRaw = val.trim();
      else if (key === "STATUS") status = val.trim().toLowerCase();
    }

    if (!uid || !dtStartRaw) continue;
    const start = parseIcsDate(dtStartRaw);
    if (!start) continue;

    const startMs = new Date(start.iso).getTime();
    if (startMs < minMs || startMs > maxMs) continue;

    let end = dtEndRaw ? parseIcsDate(dtEndRaw) : null;
    if (!end || new Date(end.iso).getTime() <= startMs) {
      const fallbackMs = start.isAllDay ? startMs + 24 * 3600 * 1000 : startMs + 3600 * 1000;
      end = {
        iso: new Date(fallbackMs).toISOString(),
        localDate: start.localDate,
        isAllDay: start.isAllDay,
      };
    }

    events.push({
      uid,
      title: summary,
      startAt: start.iso,
      endAt: end.iso,
      isAllDay: start.isAllDay,
      status: status === "cancelled" ? "cancelled" : "confirmed",
      localDate: start.localDate,
    });
  }

  return events.slice(0, 500);
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const json = makeJson(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Missing authorization header" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const body = (await req.json().catch(() => ({}))) as {
    action?: "connect" | "sync" | "disconnect";
    icsUrl?: string;
    displayName?: string;
    color?: string;
    connectionId?: string;
  };

  const action = body.action ?? "sync";

  if (action === "disconnect") {
    if (!body.connectionId) return json({ error: "connectionId required" }, 400);
    await admin
      .from("calendar_connections")
      .delete()
      .eq("id", body.connectionId)
      .eq("user_id", user.id);
    return json({ ok: true });
  }

  if (action === "connect") {
    const icsUrl = (body.icsUrl ?? "").trim();
    const fetched = await safeFetchIcs(icsUrl);
    if (!fetched.ok) {
      return json(
        {
          error: fetched.status
            ? `Could not fetch calendar feed (HTTP ${fetched.status}).`
            : "Please provide a valid public https:// Google Calendar or .ics URL.",
        },
        400
      );
    }
    const text = fetched.text;
    if (!text.includes("BEGIN:VCALENDAR")) {
      return json({ error: "The URL did not return a valid iCal (.ics) feed." }, 400);
    }

    const events = parseIcsEvents(text);
    // Keep ICS URL connections typed as 'ics' so they never collide with OAuth Google connections.
    const provider = "ics";
    const displayName =
      (body.displayName ?? "").trim() ||
      (icsUrl.includes("calendar.google.com") ? "Google Calendar (iCal)" : "External Calendar");

    const { data: conn, error: connErr } = await admin
      .from("calendar_connections")
      .insert({
        user_id: user.id,
        provider,
        external_calendar_id: icsUrl,
        display_name: displayName,
        color: body.color ?? "#38BDF8",
        sync_direction: "read",
        last_synced_at: new Date().toISOString(),
        is_enabled: true,
      })
      .select("id, provider, display_name, color, last_synced_at, is_enabled")
      .single();

    if (connErr || !conn) {
      console.error("Failed to save calendar connection:", connErr?.message);
      return json({ error: "Failed to save calendar." }, 500);
    }

    if (events.length > 0) {
      const rows = events.map((ev) => ({
        user_id: user.id,
        connection_id: conn.id,
        external_event_id: ev.uid,
        title: ev.title,
        start_at: ev.startAt,
        end_at: ev.endAt,
        is_all_day: ev.isAllDay,
        status: ev.status,
        local_date: ev.localDate,
        deleted_at: ev.status === "cancelled" ? new Date().toISOString() : null,
      }));
      await admin
        .from("external_calendar_events")
        .upsert(rows, { onConflict: "connection_id,external_event_id" });
    }

    return json({ ok: true, connection: conn, syncedCount: events.length });
  }

  // action === "sync": refresh one or all enabled ICS feed connections only
  let q = admin
    .from("calendar_connections")
    .select("id, external_calendar_id")
    .eq("user_id", user.id)
    .eq("provider", "ics")
    .eq("is_enabled", true);
  if (body.connectionId) q = q.eq("id", body.connectionId);

  const { data: conns, error: listErr } = await q;
  if (listErr) {
    console.error("Failed to list ICS connections:", listErr.message);
    return json({ error: "Failed to load calendar feeds." }, 500);
  }

  let totalEvents = 0;
  for (const conn of conns ?? []) {
    const fetched = await safeFetchIcs(conn.external_calendar_id);
    if (!fetched.ok) continue;
    const text = fetched.text;
    if (!text.includes("BEGIN:VCALENDAR")) continue;
    const events = parseIcsEvents(text);
    if (events.length > 0) {
      const rows = events.map((ev) => ({
        user_id: user.id,
        connection_id: conn.id,
        external_event_id: ev.uid,
        title: ev.title,
        start_at: ev.startAt,
        end_at: ev.endAt,
        is_all_day: ev.isAllDay,
        status: ev.status,
        local_date: ev.localDate,
        deleted_at: ev.status === "cancelled" ? new Date().toISOString() : null,
      }));
      await admin
        .from("external_calendar_events")
        .upsert(rows, { onConflict: "connection_id,external_event_id" });
      totalEvents += events.length;
    }
    await admin
      .from("calendar_connections")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", conn.id);
  }

  return json({ ok: true, syncedCount: totalEvents, connections: conns?.length ?? 0 });
});
