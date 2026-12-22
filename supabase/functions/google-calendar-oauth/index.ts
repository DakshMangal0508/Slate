import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const DEFAULT_ALLOWED_ORIGINS = [
  "https://slate-rho-teal.vercel.app",
  "http://localhost:1420",
  "http://127.0.0.1:1420",
  "http://tauri.localhost",
  "tauri://localhost",
];

function getAllowedOrigins(): Set<string> {
  const extra = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  const allowed = getAllowedOrigins();
  const allowOrigin = allowed.has(origin) ? origin : DEFAULT_ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  };
}

function validateRedirectUrl(raw?: string | null): string | null {
  if (!raw) return DEFAULT_ALLOWED_ORIGINS[0];
  try {
    const parsed = new URL(raw);
    // Allow Tauri desktop ephemeral loopback OAuth callbacks (http://127.0.0.1:<port>/oauth-callback).
    if (
      parsed.protocol === "http:" &&
      parsed.hostname === "127.0.0.1" &&
      parsed.port &&
      Number(parsed.port) >= 1024 &&
      Number(parsed.port) <= 65535 &&
      parsed.pathname === "/oauth-callback"
    ) {
      parsed.search = "";
      parsed.hash = "";
      return parsed.toString();
    }
    const isLoopbackHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "tauri.localhost");
    if (parsed.protocol !== "https:" && parsed.protocol !== "tauri:" && !isLoopbackHttp) {
      return null;
    }
    const allowed = getAllowedOrigins();
    if (!allowed.has(parsed.origin)) return null;
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function buildCalendarRedirect(base: string, status: string): Response {
  const safeBase = validateRedirectUrl(base) ?? DEFAULT_ALLOWED_ORIGINS[0];
  const target = new URL(safeBase);
  target.searchParams.set("calendar", status);
  return Response.redirect(target.toString(), 302);
}

function makeJson(req: Request) {
  const headers = getCorsHeaders(req);
  return (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    });
}

function parseValidIso(raw?: string | null): string | null {
  if (!raw) return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

async function fetchAndStoreGoogleEvents(
  admin: ReturnType<typeof createClient>,
  userId: string,
  connectionId: string,
  calendarId: string,
  accessToken: string
): Promise<number> {
  const timeMin = new Date(Date.now() - 30 * 86400_000).toISOString();
  const timeMax = new Date(Date.now() + 120 * 86400_000).toISOString();
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
    calendarId
  )}/events?singleEvents=true&maxResults=250&timeMin=${encodeURIComponent(
    timeMin
  )}&timeMax=${encodeURIComponent(timeMax)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return 0;

  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      status?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };

  const items = data.items ?? [];
  if (items.length === 0) return 0;

  // Exclude events originally pushed from Slate time_blocks so they don't render twice.
  const { data: pushedBlocks } = await admin
    .from("time_blocks")
    .select("external_event_id")
    .eq("user_id", userId)
    .eq("external_connection_id", connectionId)
    .not("external_event_id", "is", null)
    .is("deleted_at", null);
  const pushedIds = new Set((pushedBlocks ?? []).map((b) => b.external_event_id as string));

  const rows = items
    .filter((ev) => ev.id && !pushedIds.has(ev.id) && (ev.start?.dateTime || ev.start?.date))
    .map((ev) => {
      const isAllDay = Boolean(ev.start?.date && !ev.start?.dateTime);
      const startAt = ev.start?.dateTime ?? `${ev.start?.date}T00:00:00.000Z`;
      const endAt =
        ev.end?.dateTime ??
        (ev.end?.date
          ? `${ev.end.date}T00:00:00.000Z`
          : new Date(new Date(startAt).getTime() + (isAllDay ? 86400_000 : 3600_000)).toISOString());
      const localDate = ev.start?.date ?? startAt.slice(0, 10);
      return {
        user_id: userId,
        connection_id: connectionId,
        external_event_id: ev.id,
        title: ev.summary || "Google Calendar event",
        start_at: new Date(startAt).toISOString(),
        end_at: new Date(endAt).toISOString(),
        is_all_day: isAllDay,
        status: ev.status === "cancelled" ? "cancelled" : "confirmed",
        local_date: localDate,
        deleted_at: ev.status === "cancelled" ? new Date().toISOString() : null,
      };
    });

  if (rows.length > 0) {
    await admin
      .from("external_calendar_events")
      .upsert(rows, { onConflict: "connection_id,external_event_id" });
  }
  return rows.length;
}

async function refreshGoogleToken(
  admin: ReturnType<typeof createClient>,
  userId: string,
  refreshToken: string,
  clientId: string,
  clientSecret: string
): Promise<{ accessToken: string; expiresAt: string } | null> {
  const refRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!refRes.ok) {
    const errBody = await refRes.text().catch(() => "");
    console.error("Google token refresh failed:", refRes.status, errBody);
    return null;
  }
  const refreshed = (await refRes.json()) as { access_token: string; expires_in?: number };
  const expiresAt = new Date(Date.now() + (refreshed.expires_in ?? 3600) * 1000).toISOString();
  await admin
    .from("calendar_tokens")
    .update({
      access_token: refreshed.access_token,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("provider", "google");
  return { accessToken: refreshed.access_token, expiresAt };
}

async function getValidGoogleToken(
  admin: ReturnType<typeof createClient>,
  userId: string,
  clientId: string,
  clientSecret: string
): Promise<{ accessToken: string; refreshToken: string | null; expiresAt: string | null } | null> {
  const { data: tokRows, error: tokErr } = await admin.rpc("get_decrypted_calendar_token", {
    p_user_id: userId,
    p_provider: "google",
  });
  const tok = Array.isArray(tokRows) ? tokRows[0] : tokRows;
  if (tokErr || !tok) return null;
  let accessToken = (tok.access_token as string | null) ?? null;
  let expiresAt = (tok.expires_at as string | null) ?? null;
  const refreshToken = (tok.refresh_token as string | null) ?? null;
  const isExpired = !expiresAt || new Date(expiresAt).getTime() < Date.now() + 60_000;

  if (isExpired && refreshToken && clientId && clientSecret) {
    const refreshed = await refreshGoogleToken(admin, userId, refreshToken, clientId, clientSecret);
    if (refreshed) {
      accessToken = refreshed.accessToken;
      expiresAt = refreshed.expiresAt;
    }
  }
  if (!accessToken) return null;
  return { accessToken, refreshToken, expiresAt };
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);
  const json = makeJson(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";
  const callbackUrl = `${supabaseUrl}/functions/v1/google-calendar-oauth`;

  const admin = createClient(supabaseUrl, serviceRoleKey);

  // OAuth2 callback from Google (GET ?code=...&state=...)
  if (req.method === "GET") {
    const reqUrl = new URL(req.url);
    const code = reqUrl.searchParams.get("code");
    const state = reqUrl.searchParams.get("state");
    const oauthErr = reqUrl.searchParams.get("error");

    if (!state) return new Response("Missing OAuth state", { status: 400 });

    // Atomically consume OAuth state to prevent replay / TOCTOU races.
    const { data: stateRow, error: stateErr } = await admin
      .from("oauth_states")
      .delete()
      .eq("state", state)
      .select("user_id, redirect_to, created_at, provider")
      .maybeSingle();

    if (stateErr) {
      console.error("Failed to consume oauth_states:", stateErr.message);
      return new Response("OAuth state lookup failed", { status: 500 });
    }
    const isExpiredState =
      !stateRow?.created_at || Date.now() - new Date(stateRow.created_at).getTime() > 15 * 60_000;
    if (!stateRow || stateRow.provider !== "google" || isExpiredState) {
      return new Response("Invalid or expired OAuth state", { status: 400 });
    }
    const redirectBase = validateRedirectUrl(stateRow.redirect_to) ?? DEFAULT_ALLOWED_ORIGINS[0];

    if (oauthErr || !code) {
      return buildCalendarRedirect(redirectBase, "cancelled");
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => "");
      console.error("Google token exchange failed:", tokenRes.status, errBody);
      return buildCalendarRedirect(redirectBase, "error");
    }

    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    const calListRes = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!calListRes.ok) {
      const errBody = await calListRes.text().catch(() => "");
      console.error("Google calendarList failed:", calListRes.status, errBody);
      return buildCalendarRedirect(redirectBase, "error");
    }
    const calList = (await calListRes.json()) as {
      items?: Array<{ id: string; summary?: string; backgroundColor?: string; primary?: boolean }>;
    };

    const selected = (calList.items ?? []).filter((c) => c.primary).slice(0, 1);
    const toConnect = selected.length > 0 ? selected : (calList.items ?? []).slice(0, 1);
    const expiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000).toISOString();

    for (const cal of toConnect) {
      const { data: conn, error: connErr } = await admin
        .from("calendar_connections")
        .insert({
          user_id: stateRow.user_id,
          provider: "google",
          external_calendar_id: cal.id,
          display_name: cal.summary || "Google Calendar",
          color: cal.backgroundColor || "#38BDF8",
          sync_direction: "read",
          last_synced_at: new Date().toISOString(),
          is_enabled: true,
        })
        .select("id")
        .single();

      if (connErr) {
        console.error("Failed to insert calendar_connections:", connErr.message);
        return buildCalendarRedirect(redirectBase, "error");
      }

      if (conn) {
        const { error: tokErr } = await admin.from("calendar_tokens").upsert({
          connection_id: conn.id,
          user_id: stateRow.user_id,
          provider: "google",
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token ?? null,
          expires_at: expiresAt,
          updated_at: new Date().toISOString(),
        });
        if (tokErr) {
          console.error("Failed to upsert calendar_tokens:", tokErr.message);
          return buildCalendarRedirect(redirectBase, "error");
        }

        await fetchAndStoreGoogleEvents(
          admin,
          stateRow.user_id,
          conn.id,
          cal.id,
          tokens.access_token
        );
      }
    }

    return buildCalendarRedirect(redirectBase, "connected");
  }

  // Authenticated POST actions: start | sync | disconnect
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Missing authorization header" }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) return json({ error: "Unauthorized" }, 401);

  const body = (await req.json().catch(() => ({}))) as {
    action?:
      | "start"
      | "sync"
      | "disconnect"
      | "list-calendars"
      | "toggle-calendar"
      | "set-sync-direction"
      | "push-block";
    redirectTo?: string;
    connectionId?: string;
    calendarId?: string;
    summary?: string;
    color?: string;
    enabled?: boolean;
    syncDirection?: "read" | "two_way";
    blockId?: string;
    title?: string;
    notes?: string;
    startIso?: string;
    endIso?: string;
    deleteExternal?: boolean;
  };

  if (body.action === "start") {
    if (!clientId || !clientSecret) {
      return json({
        ok: false,
        configured: false,
        callbackUrl,
        error:
          "Google OAuth credentials are not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Supabase Edge Function Secrets.",
      });
    }

    const safeRedirect = validateRedirectUrl(body.redirectTo);
    if (!safeRedirect) {
      return json({ ok: false, error: "Invalid redirect URL." }, 400);
    }

    const state = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
    const { error: insertStateErr } = await admin.from("oauth_states").insert({
      state,
      user_id: user.id,
      provider: "google",
      redirect_to: safeRedirect,
    });
    if (insertStateErr) {
      console.error("Failed to persist oauth_states:", insertStateErr.message);
      return json({ ok: false, error: "Failed to start OAuth session." }, 500);
    }

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", callbackUrl);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set(
      "scope",
      "https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events"
    );
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("prompt", "consent");
    authUrl.searchParams.set("state", state);

    return json({ ok: true, configured: true, url: authUrl.toString() });
  }

  if (body.action === "list-calendars") {
    const tokenInfo = await getValidGoogleToken(admin, user.id, clientId, clientSecret);
    if (!tokenInfo) {
      return json({
        ok: false,
        error: "No active Google Calendar token found. Reconnect Google Calendar first.",
      });
    }

    const calListRes = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
      headers: { Authorization: `Bearer ${tokenInfo.accessToken}` },
    });
    if (!calListRes.ok) {
      const errBody = await calListRes.text().catch(() => "");
      console.error("Failed to list Google calendars:", calListRes.status, errBody);
      return json({ ok: false, error: "Could not load your Google calendars." }, 502);
    }

    const calList = (await calListRes.json()) as {
      items?: Array<{
        id: string;
        summary?: string;
        summaryOverride?: string;
        backgroundColor?: string;
        primary?: boolean;
        accessRole?: string;
      }>;
    };

    const { data: existingConns } = await admin
      .from("calendar_connections")
      .select("id, external_calendar_id, is_enabled")
      .eq("user_id", user.id)
      .eq("provider", "google");

    const connByCalId = new Map<string, { id: string; isEnabled: boolean }>();
    for (const c of existingConns ?? []) {
      connByCalId.set(c.external_calendar_id, { id: c.id, isEnabled: Boolean(c.is_enabled) });
    }

    const calendars = (calList.items ?? []).map((cal) => {
      const match = connByCalId.get(cal.id);
      return {
        id: cal.id,
        summary: cal.summaryOverride || cal.summary || cal.id,
        backgroundColor: cal.backgroundColor || "#38BDF8",
        primary: Boolean(cal.primary),
        accessRole: cal.accessRole || "reader",
        connected: Boolean(match?.isEnabled),
        connectionId: match?.id ?? null,
      };
    });

    calendars.sort((a, b) => {
      if (a.primary !== b.primary) return a.primary ? -1 : 1;
      return a.summary.localeCompare(b.summary);
    });

    return json({ ok: true, calendars });
  }

  if (body.action === "toggle-calendar") {
    if (!body.calendarId) return json({ ok: false, error: "calendarId required" }, 400);
    const enabled = Boolean(body.enabled);

    const { data: allGoogleConns } = await admin
      .from("calendar_connections")
      .select("id, external_calendar_id, is_enabled")
      .eq("user_id", user.id)
      .eq("provider", "google");

    const existing = (allGoogleConns ?? []).find(
      (c) => c.external_calendar_id === body.calendarId
    );

    if (!enabled) {
      if (!existing) return json({ ok: true, syncedCount: 0 });
      // Keep the last Google connection row disabled instead of deleting so the OAuth token stays intact.
      if ((allGoogleConns ?? []).length <= 1) {
        await admin
          .from("calendar_connections")
          .update({ is_enabled: false })
          .eq("id", existing.id)
          .eq("user_id", user.id);
      } else {
        await admin
          .from("calendar_connections")
          .delete()
          .eq("id", existing.id)
          .eq("user_id", user.id);
      }
      return json({ ok: true, syncedCount: 0 });
    }

    const tokenInfo = await getValidGoogleToken(admin, user.id, clientId, clientSecret);
    if (!tokenInfo) {
      return json({
        ok: false,
        error: "No active Google Calendar token found. Reconnect Google Calendar first.",
      });
    }

    let connectionId = existing?.id as string | undefined;
    if (connectionId) {
      await admin
        .from("calendar_connections")
        .update({
          is_enabled: true,
          display_name: body.summary || "Google Calendar",
          color: body.color || "#38BDF8",
          last_synced_at: new Date().toISOString(),
        })
        .eq("id", connectionId)
        .eq("user_id", user.id);
    } else {
      const { data: inserted, error: insErr } = await admin
        .from("calendar_connections")
        .insert({
          user_id: user.id,
          provider: "google",
          external_calendar_id: body.calendarId,
          display_name: body.summary || "Google Calendar",
          color: body.color || "#38BDF8",
          sync_direction: "read",
          last_synced_at: new Date().toISOString(),
          is_enabled: true,
        })
        .select("id")
        .single();
      if (insErr || !inserted) {
        console.error("Failed to connect secondary Google calendar:", insErr?.message);
        return json({ ok: false, error: "Failed to add calendar." }, 500);
      }
      connectionId = inserted.id;
    }

    await admin.from("calendar_tokens").upsert({
      connection_id: connectionId,
      user_id: user.id,
      provider: "google",
      access_token: tokenInfo.accessToken,
      refresh_token: tokenInfo.refreshToken,
      expires_at: tokenInfo.expiresAt,
      updated_at: new Date().toISOString(),
    });

    const syncedCount = await fetchAndStoreGoogleEvents(
      admin,
      user.id,
      connectionId,
      body.calendarId,
      tokenInfo.accessToken
    );

    return json({ ok: true, connectionId, syncedCount });
  }

  if (body.action === "set-sync-direction") {
    if (
      !body.connectionId ||
      (body.syncDirection !== "read" && body.syncDirection !== "two_way")
    ) {
      return json({ ok: false, error: "Valid connectionId and syncDirection required" }, 400);
    }
    const { error: updErr } = await admin
      .from("calendar_connections")
      .update({ sync_direction: body.syncDirection })
      .eq("id", body.connectionId)
      .eq("user_id", user.id)
      .eq("provider", "google");
    if (updErr) {
      console.error("Failed to update sync direction:", updErr.message);
      return json({ ok: false, error: "Failed to update sync direction." }, 500);
    }
    return json({ ok: true });
  }

  if (body.action === "push-block") {
    if (!body.blockId) return json({ ok: false, error: "blockId required" }, 400);
    const tokenInfo = await getValidGoogleToken(admin, user.id, clientId, clientSecret);
    if (!tokenInfo) {
      return json({ ok: false, error: "No active Google Calendar connection found." });
    }

    const { data: blockRow } = await admin
      .from("time_blocks")
      .select("id, external_event_id, external_connection_id, title, notes, start_at, end_at")
      .eq("id", body.blockId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!blockRow) {
      return json({ ok: false, error: "Time block not found. Sync your planner first." }, 404);
    }

    let targetConn: { id: string; external_calendar_id: string } | null = null;
    const preferredConnId = body.connectionId ?? (blockRow?.external_connection_id as string | null);

    if (preferredConnId) {
      const { data: c } = await admin
        .from("calendar_connections")
        .select("id, external_calendar_id")
        .eq("id", preferredConnId)
        .eq("user_id", user.id)
        .eq("provider", "google")
        .maybeSingle();
      targetConn = c;
    }
    if (!targetConn) {
      const { data: cList } = await admin
        .from("calendar_connections")
        .select("id, external_calendar_id, sync_direction")
        .eq("user_id", user.id)
        .eq("provider", "google")
        .eq("is_enabled", true)
        .order("created_at", { ascending: true });
      const twoWay = (cList ?? []).find((c) => c.sync_direction === "two_way");
      targetConn = twoWay ?? (cList ?? [])[0] ?? null;
    }
    if (!targetConn) {
      return json({ ok: false, error: "Enable a Google Calendar first." });
    }

    const existingEventId = blockRow?.external_event_id as string | null | undefined;
    const baseEventsUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      targetConn.external_calendar_id
    )}/events`;

    if (body.deleteExternal) {
      if (existingEventId) {
        await fetch(`${baseEventsUrl}/${encodeURIComponent(existingEventId)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${tokenInfo.accessToken}` },
        }).catch(() => {});
        await admin
          .from("time_blocks")
          .update({ external_event_id: null, external_connection_id: null })
          .eq("id", body.blockId)
          .eq("user_id", user.id);
      }
      return json({ ok: true, deleted: true });
    }

    const summary = body.title || (blockRow?.title as string) || "Slate Focus Block";
    const description = body.notes ?? (blockRow?.notes as string | null) ?? "Synced from Slate";
    const startIso = parseValidIso(body.startIso || (blockRow.start_at as string));
    const endIso = parseValidIso(body.endIso || (blockRow.end_at as string));
    if (!startIso || !endIso || Date.parse(endIso) <= Date.parse(startIso)) {
      return json({ ok: false, error: "Valid startIso and endIso (end after start) are required." }, 400);
    }

    const eventPayload = {
      summary,
      description,
      start: { dateTime: startIso },
      end: { dateTime: endIso },
    };

    const gRes = await fetch(
      existingEventId ? `${baseEventsUrl}/${encodeURIComponent(existingEventId)}` : baseEventsUrl,
      {
        method: existingEventId ? "PATCH" : "POST",
        headers: {
          Authorization: `Bearer ${tokenInfo.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventPayload),
      }
    );

    if (gRes.status === 403) {
      return json({
        ok: false,
        needsReconnect: true,
        error: "Click Reconnect Google once in Settings to grant event write permission.",
      });
    }
    if (!gRes.ok) {
      const errBody = await gRes.text().catch(() => "");
      console.error("Google event push failed:", gRes.status, errBody);
      return json({ ok: false, error: `Google Calendar rejected event (${gRes.status}).` }, 502);
    }

    const saved = (await gRes.json()) as { id: string };
    await admin
      .from("time_blocks")
      .update({
        external_event_id: saved.id,
        external_connection_id: targetConn.id,
      })
      .eq("id", body.blockId)
      .eq("user_id", user.id);

    // Ensure duplicate copy is cleaned out of external_calendar_events if it existed
    await admin
      .from("external_calendar_events")
      .delete()
      .eq("connection_id", targetConn.id)
      .eq("external_event_id", saved.id);

    return json({ ok: true, externalEventId: saved.id, connectionId: targetConn.id });
  }

  if (body.action === "disconnect") {
    if (!body.connectionId) return json({ error: "connectionId required" }, 400);
    await admin
      .from("calendar_connections")
      .delete()
      .eq("id", body.connectionId)
      .eq("user_id", user.id);
    return json({ ok: true });
  }

  // action === "sync": refresh tokens if expired and re-pull Google events
  const { data: conns } = await admin
    .from("calendar_connections")
    .select("id, external_calendar_id")
    .eq("user_id", user.id)
    .eq("provider", "google")
    .eq("is_enabled", true);

  let syncedCount = 0;
  const tokenInfo = await getValidGoogleToken(admin, user.id, clientId, clientSecret);
  if (!tokenInfo) {
    return json({ ok: true, syncedCount: 0 });
  }

  for (const conn of conns ?? []) {
    syncedCount += await fetchAndStoreGoogleEvents(
      admin,
      user.id,
      conn.id,
      conn.external_calendar_id,
      tokenInfo.accessToken
    );
    await admin
      .from("calendar_connections")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", conn.id);
  }

  return json({ ok: true, syncedCount });
});
