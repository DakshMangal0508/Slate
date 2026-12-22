import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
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
  const { data: tok } = await admin
    .from("calendar_tokens")
    .select("access_token, refresh_token, expires_at")
    .eq("user_id", userId)
    .eq("provider", "google")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!tok) return null;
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
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });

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

    const { data: stateRow, error: stateErr } = await admin
      .from("oauth_states")
      .select("user_id, redirect_to, created_at, provider")
      .eq("state", state)
      .maybeSingle();

    await admin.from("oauth_states").delete().eq("state", state);

    if (stateErr) {
      console.error("Failed to read oauth_states:", stateErr.message);
      return new Response("OAuth state lookup failed", { status: 500 });
    }
    const isExpiredState =
      !stateRow?.created_at || Date.now() - new Date(stateRow.created_at).getTime() > 15 * 60_000;
    if (!stateRow || stateRow.provider !== "google" || isExpiredState) {
      return new Response("Invalid or expired OAuth state", { status: 400 });
    }
    const redirectBase = stateRow.redirect_to || "http://localhost:1420";

    if (oauthErr || !code) {
      return Response.redirect(`${redirectBase}?calendar=cancelled`, 302);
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
      return Response.redirect(`${redirectBase}?calendar=error`, 302);
    }

    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    const calListRes = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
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
        return Response.redirect(`${redirectBase}?calendar=error`, 302);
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
          return Response.redirect(`${redirectBase}?calendar=error`, 302);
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

    return Response.redirect(`${redirectBase}?calendar=connected`, 302);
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

    const state = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
    const { error: insertStateErr } = await admin.from("oauth_states").insert({
      state,
      user_id: user.id,
      provider: "google",
      redirect_to: body.redirectTo || "http://localhost:1420",
    });
    if (insertStateErr) {
      console.error("Failed to persist oauth_states:", insertStateErr.message);
      return json({ ok: false, error: `Failed to start OAuth session: ${insertStateErr.message}` }, 500);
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
        return json({ ok: false, error: insErr?.message ?? "Failed to add calendar." }, 500);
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
    if (!body.connectionId || !body.syncDirection) {
      return json({ ok: false, error: "connectionId and syncDirection required" }, 400);
    }
    const { error: updErr } = await admin
      .from("calendar_connections")
      .update({ sync_direction: body.syncDirection })
      .eq("id", body.connectionId)
      .eq("user_id", user.id);
    if (updErr) return json({ ok: false, error: updErr.message }, 500);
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
    const startIso = body.startIso || (blockRow?.start_at as string);
    const endIso = body.endIso || (blockRow?.end_at as string);
    if (!startIso || !endIso) {
      return json({ ok: false, error: "startIso and endIso are required." }, 400);
    }

    const eventPayload = {
      summary,
      description,
      start: { dateTime: new Date(startIso).toISOString() },
      end: { dateTime: new Date(endIso).toISOString() },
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
