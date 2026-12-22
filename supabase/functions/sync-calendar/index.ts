import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function isSafeHttpsCalendarUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return false;
    if (url.port && url.port !== "443") return false;
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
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
  return {
    iso: new Date(iso).toISOString(),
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
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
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
    if (!isSafeHttpsCalendarUrl(icsUrl)) {
      return json({ error: "Please provide a valid public https:// Google Calendar or .ics URL." }, 400);
    }

    const res = await fetch(icsUrl, { headers: { "User-Agent": "SlateCalendarSync/1.0" } });
    if (!res.ok) {
      return json({ error: `Could not fetch calendar feed (HTTP ${res.status}).` }, 400);
    }
    const text = await res.text();
    if (!text.includes("BEGIN:VCALENDAR")) {
      return json({ error: "The URL did not return a valid iCal (.ics) feed." }, 400);
    }

    const events = parseIcsEvents(text);
    const provider = icsUrl.includes("calendar.google.com") ? "google" : "ics";
    const displayName = (body.displayName ?? "").trim() || (provider === "google" ? "Google Calendar" : "External Calendar");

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

    if (connErr || !conn) return json({ error: connErr?.message ?? "Failed to save calendar" }, 500);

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

  // action === "sync": refresh one or all enabled connections
  let q = admin
    .from("calendar_connections")
    .select("id, external_calendar_id")
    .eq("user_id", user.id)
    .eq("is_enabled", true);
  if (body.connectionId) q = q.eq("id", body.connectionId);

  const { data: conns, error: listErr } = await q;
  if (listErr) return json({ error: listErr.message }, 500);

  let totalEvents = 0;
  for (const conn of conns ?? []) {
    if (!isSafeHttpsCalendarUrl(conn.external_calendar_id)) continue;
    const res = await fetch(conn.external_calendar_id, {
      headers: { "User-Agent": "SlateCalendarSync/1.0" },
    });
    if (!res.ok) continue;
    const text = await res.text();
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
