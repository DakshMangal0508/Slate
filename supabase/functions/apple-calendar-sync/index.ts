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

function basicAuth(user: string, pass: string): string {
  const bytes = new TextEncoder().encode(`${user}:${pass}`);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return `Basic ${btoa(binary)}`;
}

const MAX_XML_BYTES = 5 * 1024 * 1024;

function isAllowedIcloudCaldavUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    if (parsed.port && parsed.port !== "443") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return host === "caldav.icloud.com" || /^p\d+-caldav\.icloud\.com$/.test(host);
  } catch {
    return false;
  }
}

async function readTextCapped(res: Response, maxBytes = MAX_XML_BYTES): Promise<string | null> {
  const contentLen = Number(res.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLen) && contentLen > maxBytes) return null;
  if (!res.body) return await res.text();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(merged);
}

function unfoldIcs(text: string): string {
  return text.replace(/\r?\n[ \t]/g, "");
}

function unescapeText(val: string): string {
  return val.replace(/\\n/g, " ").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\").trim();
}

function parseIcsDate(raw: string): { iso: string; localDate: string; isAllDay: boolean } | null {
  const clean = raw.trim();
  if (/^\d{8}$/.test(clean)) {
    const y = clean.slice(0, 4);
    const m = clean.slice(4, 6);
    const d = clean.slice(6, 8);
    return { iso: `${y}-${m}-${d}T00:00:00.000Z`, localDate: `${y}-${m}-${d}`, isAllDay: true };
  }
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!match) return null;
  const [, y, m, d, hh, mm, ss, z] = match;
  const iso = `${y}-${m}-${d}T${hh}:${mm}:${ss}${z || "Z"}`;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return { iso: dt.toISOString(), localDate: `${y}-${m}-${d}`, isAllDay: false };
}

function extractEventsFromCalDavXml(xml: string) {
  const blocks = xml.split(/<[^>]*calendar-data[^>]*>/i).slice(1);
  const events: Array<{
    uid: string;
    title: string;
    startAt: string;
    endAt: string;
    isAllDay: boolean;
    localDate: string;
  }> = [];

  for (const rawBlock of blocks) {
    const endTag = rawBlock.search(/<\/[^>]*calendar-data>/i);
    const ics = (endTag >= 0 ? rawBlock.slice(0, endTag) : rawBlock)
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
    for (const v of unfoldIcs(ics).split("BEGIN:VEVENT").slice(1)) {
      const endV = v.indexOf("END:VEVENT");
      const body = endV >= 0 ? v.slice(0, endV) : v;
      let uid = "";
      let summary = "Apple Calendar event";
      let dtStart = "";
      let dtEnd = "";
      for (const line of body.split(/\r?\n/)) {
        const idx = line.indexOf(":");
        if (idx < 0) continue;
        const key = line.slice(0, idx).split(";")[0].toUpperCase();
        const val = line.slice(idx + 1);
        if (key === "UID") uid = val.trim();
        else if (key === "SUMMARY") summary = unescapeText(val) || "Apple Calendar event";
        else if (key === "DTSTART") dtStart = val.trim();
        else if (key === "DTEND") dtEnd = val.trim();
      }
      if (!uid || !dtStart) continue;
      const start = parseIcsDate(dtStart);
      if (!start) continue;
      const end = dtEnd ? parseIcsDate(dtEnd) : null;
      const fallbackMs = new Date(start.iso).getTime() + (start.isAllDay ? 86400_000 : 3600_000);
      events.push({
        uid,
        title: summary,
        startAt: start.iso,
        endAt: end && new Date(end.iso).getTime() > new Date(start.iso).getTime() ? end.iso : new Date(fallbackMs).toISOString(),
        isAllDay: start.isAllDay,
        localDate: start.localDate,
      });
    }
  }
  return events.slice(0, 300);
}

async function fetchIcloudSafe(url: string, init: RequestInit): Promise<Response | null> {
  if (!isAllowedIcloudCaldavUrl(url)) return null;
  let current = url;
  for (let hop = 0; hop < 3; hop++) {
    const res = await fetch(current, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return null;
      const next = new URL(loc, current).toString();
      if (!isAllowedIcloudCaldavUrl(next)) return null;
      current = next;
      continue;
    }
    return res;
  }
  return null;
}

async function discoverIcloudCalendarHome(auth: string): Promise<string | null> {
  const principalXml = `<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:"><D:prop><D:current-user-principal/></D:prop></D:propfind>`;

  const pRes = await fetchIcloudSafe("https://caldav.icloud.com/", {
    method: "PROPFIND",
    headers: { Authorization: auth, Depth: "0", "Content-Type": "application/xml" },
    body: principalXml,
  });
  if (!pRes?.ok) return null;
  const pText = await readTextCapped(pRes);
  if (!pText) return null;
  const pMatch = pText.match(/current-user-principal[^>]*>[\s\S]*?<[^>]*href[^>]*>([^<]+)</i);
  if (!pMatch) return null;
  const rawPrincipal = pMatch[1].trim();
  const principalUrl = rawPrincipal.startsWith("http")
    ? rawPrincipal
    : `https://caldav.icloud.com${rawPrincipal.startsWith("/") ? "" : "/"}${rawPrincipal}`;
  if (!isAllowedIcloudCaldavUrl(principalUrl)) return null;

  const homeXml = `<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">
  <D:prop><C:calendar-home-set/></D:prop>
</D:propfind>`;

  const hRes = await fetchIcloudSafe(principalUrl, {
    method: "PROPFIND",
    headers: { Authorization: auth, Depth: "0", "Content-Type": "application/xml" },
    body: homeXml,
  });
  if (!hRes?.ok) return null;
  const hText = await readTextCapped(hRes);
  if (!hText) return null;
  const hMatch = hText.match(/calendar-home-set[^>]*>[\s\S]*?<[^>]*href[^>]*>([^<]+)</i);
  if (!hMatch) return null;
  const rawHome = hMatch[1].trim();
  const homeUrl = rawHome.startsWith("http")
    ? rawHome
    : new URL(rawHome, principalUrl).toString();
  return isAllowedIcloudCaldavUrl(homeUrl) ? homeUrl : null;
}

async function fetchIcloudEvents(calendarUrl: string, auth: string) {
  if (!isAllowedIcloudCaldavUrl(calendarUrl)) return [];
  const min = new Date(Date.now() - 30 * 86400_000).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const max = new Date(Date.now() + 120 * 86400_000).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const reportXml = `<?xml version="1.0" encoding="utf-8" ?>
<C:calendar-query xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">
  <D:prop><D:getetag/><C:calendar-data/></D:prop>
  <C:filter>
    <C:comp-filter name="VCALENDAR">
      <C:comp-filter name="VEVENT">
        <C:time-range start="${min}" end="${max}"/>
      </C:comp-filter>
    </C:comp-filter>
  </C:filter>
</C:calendar-query>`;

  const res = await fetchIcloudSafe(calendarUrl, {
    method: "REPORT",
    headers: { Authorization: auth, Depth: "1", "Content-Type": "application/xml" },
    body: reportXml,
  });
  if (!res?.ok) return [];
  const text = await readTextCapped(res);
  if (!text) return [];
  return extractEventsFromCalDavXml(text);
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
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const body = (await req.json().catch(() => ({}))) as {
    action?: "connect" | "sync" | "disconnect";
    appleId?: string;
    appPassword?: string;
    displayName?: string;
    color?: string;
    connectionId?: string;
  };

  if (body.action === "disconnect") {
    if (!body.connectionId) return json({ error: "connectionId required" }, 400);
    await admin.from("calendar_connections").delete().eq("id", body.connectionId).eq("user_id", user.id);
    return json({ ok: true });
  }

  if (body.action === "connect") {
    const appleId = (body.appleId ?? "").trim();
    const appPassword = (body.appPassword ?? "").trim();
    if (!appleId || !appPassword) {
      return json({ error: "Apple ID email and app-specific password are required." }, 400);
    }

    const auth = basicAuth(appleId, appPassword);
    const homeUrl = await discoverIcloudCalendarHome(auth);
    if (!homeUrl) {
      return json({ error: "Could not sign in to iCloud CalDAV. Verify your Apple ID and app-specific password." }, 401);
    }

    const events = await fetchIcloudEvents(homeUrl, auth);
    const { data: conn, error: connErr } = await admin
      .from("calendar_connections")
      .insert({
        user_id: user.id,
        provider: "apple",
        account_email: appleId,
        external_calendar_id: homeUrl,
        display_name: (body.displayName ?? "").trim() || "Apple Calendar",
        color: body.color ?? "#F87171",
        sync_direction: "read",
        last_synced_at: new Date().toISOString(),
        is_enabled: true,
      })
      .select("id")
      .single();

    if (connErr || !conn) {
      console.error("Failed to save Apple Calendar:", connErr?.message);
      return json({ error: "Failed to save Apple Calendar." }, 500);
    }

    await admin.from("calendar_tokens").upsert({
      connection_id: conn.id,
      user_id: user.id,
      provider: "apple",
      caldav_username: appleId,
      caldav_password: appPassword,
      updated_at: new Date().toISOString(),
    });

    if (events.length > 0) {
      await admin.from("external_calendar_events").upsert(
        events.map((ev) => ({
          user_id: user.id,
          connection_id: conn.id,
          external_event_id: ev.uid,
          title: ev.title,
          start_at: ev.startAt,
          end_at: ev.endAt,
          is_all_day: ev.isAllDay,
          status: "confirmed",
          local_date: ev.localDate,
        })),
        { onConflict: "connection_id,external_event_id" }
      );
    }

    return json({ ok: true, syncedCount: events.length });
  }

  // action === "sync"
  const { data: conns } = await admin
    .from("calendar_connections")
    .select("id, external_calendar_id")
    .eq("user_id", user.id)
    .eq("provider", "apple")
    .eq("is_enabled", true);

  let syncedCount = 0;
  for (const conn of conns ?? []) {
    const { data: tokRows } = await admin.rpc("get_decrypted_calendar_token_by_connection", {
      p_connection_id: conn.id,
    });
    const tok = Array.isArray(tokRows) ? tokRows[0] : tokRows;
    if (!tok?.caldav_username || !tok?.caldav_password) continue;

    const events = await fetchIcloudEvents(
      conn.external_calendar_id,
      basicAuth(tok.caldav_username, tok.caldav_password)
    );
    if (events.length > 0) {
      await admin.from("external_calendar_events").upsert(
        events.map((ev) => ({
          user_id: user.id,
          connection_id: conn.id,
          external_event_id: ev.uid,
          title: ev.title,
          start_at: ev.startAt,
          end_at: ev.endAt,
          is_all_day: ev.isAllDay,
          status: "confirmed",
          local_date: ev.localDate,
        })),
        { onConflict: "connection_id,external_event_id" }
      );
      syncedCount += events.length;
    }
    await admin.from("calendar_connections").update({ last_synced_at: new Date().toISOString() }).eq("id", conn.id);
  }

  return json({ ok: true, syncedCount });
});
