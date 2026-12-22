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

function basicAuth(user: string, pass: string): string {
  return `Basic ${btoa(`${user}:${pass}`)}`;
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
  return { iso: new Date(iso).toISOString(), localDate: `${y}-${m}-${d}`, isAllDay: false };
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

async function discoverIcloudCalendarHome(auth: string): Promise<string | null> {
  const principalXml = `<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:"><D:prop><D:current-user-principal/></D:prop></D:propfind>`;

  const pRes = await fetch("https://caldav.icloud.com/", {
    method: "PROPFIND",
    headers: { Authorization: auth, Depth: "0", "Content-Type": "application/xml" },
    body: principalXml,
  });
  if (!pRes.ok) return null;
  const pText = await pRes.text();
  const pMatch = pText.match(/current-user-principal[^>]*>[\s\S]*?<[^>]*href[^>]*>([^<]+)</i);
  if (!pMatch) return null;
  const principalUrl = pMatch[1].startsWith("http")
    ? pMatch[1]
    : `https://caldav.icloud.com${pMatch[1]}`;

  const homeXml = `<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">
  <D:prop><C:calendar-home-set/></D:prop>
</D:propfind>`;

  const hRes = await fetch(principalUrl, {
    method: "PROPFIND",
    headers: { Authorization: auth, Depth: "0", "Content-Type": "application/xml" },
    body: homeXml,
  });
  if (!hRes.ok) return null;
  const hText = await hRes.text();
  const hMatch = hText.match(/calendar-home-set[^>]*>[\s\S]*?<[^>]*href[^>]*>([^<]+)</i);
  if (!hMatch) return null;
  return hMatch[1].startsWith("http") ? hMatch[1] : `https://caldav.icloud.com${hMatch[1]}`;
}

async function fetchIcloudEvents(calendarUrl: string, auth: string) {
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

  const res = await fetch(calendarUrl, {
    method: "REPORT",
    headers: { Authorization: auth, Depth: "1", "Content-Type": "application/xml" },
    body: reportXml,
  });
  if (!res.ok) return [];
  return extractEventsFromCalDavXml(await res.text());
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

    if (connErr || !conn) return json({ error: connErr?.message ?? "Failed to save Apple Calendar" }, 500);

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
    const { data: tok } = await admin
      .from("calendar_tokens")
      .select("caldav_username, caldav_password")
      .eq("connection_id", conn.id)
      .maybeSingle();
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
