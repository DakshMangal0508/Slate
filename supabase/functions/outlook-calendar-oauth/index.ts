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

async function fetchAndStoreOutlookEvents(
  admin: ReturnType<typeof createClient>,
  userId: string,
  connectionId: string,
  calendarId: string,
  accessToken: string
): Promise<number> {
  const startDateTime = new Date(Date.now() - 30 * 86400_000).toISOString();
  const endDateTime = new Date(Date.now() + 120 * 86400_000).toISOString();
  const url = `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(
    calendarId
  )}/calendarView?startDateTime=${encodeURIComponent(startDateTime)}&endDateTime=${encodeURIComponent(
    endDateTime
  )}&$top=200&$select=id,subject,start,end,isAllDay,isCancelled`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Prefer: 'outlook.timezone="UTC"',
    },
  });
  if (!res.ok) return 0;

  const data = (await res.json()) as {
    value?: Array<{
      id: string;
      subject?: string;
      isAllDay?: boolean;
      isCancelled?: boolean;
      start?: { dateTime?: string; timeZone?: string };
      end?: { dateTime?: string; timeZone?: string };
    }>;
  };

  const items = data.value ?? [];
  if (items.length === 0) return 0;

  const { data: pushedBlocks } = await admin
    .from("time_blocks")
    .select("external_event_id")
    .eq("user_id", userId)
    .eq("external_connection_id", connectionId)
    .not("external_event_id", "is", null)
    .is("deleted_at", null);
  const pushedIds = new Set((pushedBlocks ?? []).map((b) => b.external_event_id as string));

  const normalizeIso = (raw?: string) => {
    if (!raw) return new Date().toISOString();
    return raw.endsWith("Z") ? raw : `${raw}Z`;
  };

  const rows = items
    .filter((ev) => ev.id && !pushedIds.has(ev.id) && ev.start?.dateTime)
    .map((ev) => {
      const startAt = normalizeIso(ev.start?.dateTime);
      const endAt = ev.end?.dateTime
        ? normalizeIso(ev.end.dateTime)
        : new Date(new Date(startAt).getTime() + (ev.isAllDay ? 86400_000 : 3600_000)).toISOString();
      return {
        user_id: userId,
        connection_id: connectionId,
        external_event_id: ev.id,
        title: ev.subject || "Outlook event",
        start_at: new Date(startAt).toISOString(),
        end_at: new Date(endAt).toISOString(),
        is_all_day: Boolean(ev.isAllDay),
        status: ev.isCancelled ? "cancelled" : "confirmed",
        local_date: startAt.slice(0, 10),
        deleted_at: ev.isCancelled ? new Date().toISOString() : null,
      };
    });

  if (rows.length > 0) {
    await admin
      .from("external_calendar_events")
      .upsert(rows, { onConflict: "connection_id,external_event_id" });
  }
  return rows.length;
}

async function refreshOutlookToken(
  admin: ReturnType<typeof createClient>,
  userId: string,
  refreshToken: string,
  clientId: string,
  clientSecret: string,
  tenantId: string
): Promise<{ accessToken: string; refreshToken: string; expiresAt: string } | null> {
  const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`;
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
      scope: "openid profile email offline_access Calendars.Read Calendars.ReadWrite",
    }),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    console.error("Outlook token refresh failed:", res.status, errBody);
    return null;
  }
  const refreshed = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
  const expiresAt = new Date(Date.now() + (refreshed.expires_in ?? 3600) * 1000).toISOString();
  const nextRefresh = refreshed.refresh_token || refreshToken;
  await admin
    .from("calendar_tokens")
    .update({
      access_token: refreshed.access_token,
      refresh_token: nextRefresh,
      expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .eq("provider", "outlook");
  return { accessToken: refreshed.access_token, refreshToken: nextRefresh, expiresAt };
}

async function getValidOutlookToken(
  admin: ReturnType<typeof createClient>,
  userId: string,
  clientId: string,
  clientSecret: string,
  tenantId: string
): Promise<{ accessToken: string; refreshToken: string | null; expiresAt: string | null } | null> {
  const { data: tokRows, error: tokErr } = await admin.rpc("get_decrypted_calendar_token", {
    p_user_id: userId,
    p_provider: "outlook",
  });
  const tok = Array.isArray(tokRows) ? tokRows[0] : tokRows;
  if (tokErr || !tok) return null;
  let accessToken = (tok.access_token as string | null) ?? null;
  let refreshToken = (tok.refresh_token as string | null) ?? null;
  let expiresAt = (tok.expires_at as string | null) ?? null;
  const isExpired = !expiresAt || new Date(expiresAt).getTime() < Date.now() + 60_000;

  if (isExpired && refreshToken && clientId && clientSecret) {
    const refreshed = await refreshOutlookToken(
      admin,
      userId,
      refreshToken,
      clientId,
      clientSecret,
      tenantId
    );
    if (refreshed) {
      accessToken = refreshed.accessToken;
      refreshToken = refreshed.refreshToken;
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
  const clientId = Deno.env.get("MICROSOFT_CLIENT_ID") ?? "";
  const clientSecret = Deno.env.get("MICROSOFT_CLIENT_SECRET") ?? "";
  const tenantId = Deno.env.get("MICROSOFT_TENANT_ID") || "common";
  const callbackUrl = `${supabaseUrl}/functions/v1/outlook-calendar-oauth`;

  const admin = createClient(supabaseUrl, serviceRoleKey);

  // OAuth2 callback from Microsoft (GET ?code=...&state=...)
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
    const isExpired =
      !stateRow?.created_at || Date.now() - new Date(stateRow.created_at).getTime() > 15 * 60_000;
    if (!stateRow || stateRow.provider !== "outlook" || isExpired) {
      return new Response("Invalid or expired OAuth state", { status: 400 });
    }

    const redirectBase = validateRedirectUrl(stateRow.redirect_to) ?? DEFAULT_ALLOWED_ORIGINS[0];
    if (oauthErr || !code) {
      return buildCalendarRedirect(redirectBase, "outlook-cancelled");
    }

    const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(
      tenantId
    )}/oauth2/v2.0/token`;
    const tokenRes = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        grant_type: "authorization_code",
        scope: "openid profile email offline_access Calendars.Read Calendars.ReadWrite",
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => "");
      console.error("Outlook token exchange failed:", tokenRes.status, errBody);
      return buildCalendarRedirect(redirectBase, "outlook-error");
    }

    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    const calListRes = await fetch("https://graph.microsoft.com/v1.0/me/calendars", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!calListRes.ok) {
      const errBody = await calListRes.text().catch(() => "");
      console.error("Outlook calendar list failed:", calListRes.status, errBody);
      return buildCalendarRedirect(redirectBase, "outlook-error");
    }
    const calList = (await calListRes.json()) as {
      value?: Array<{
        id: string;
        name?: string;
        hexColor?: string;
        isDefaultCalendar?: boolean;
      }>;
    };

    const selected = (calList.value ?? []).filter((c) => c.isDefaultCalendar).slice(0, 1);
    const toConnect = selected.length > 0 ? selected : (calList.value ?? []).slice(0, 1);
    const expiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000).toISOString();

    for (const cal of toConnect) {
      const { data: conn, error: connErr } = await admin
        .from("calendar_connections")
        .insert({
          user_id: stateRow.user_id,
          provider: "outlook",
          external_calendar_id: cal.id,
          display_name: cal.name || "Outlook Calendar",
          color: cal.hexColor || "#0EA5E9",
          sync_direction: "read",
          last_synced_at: new Date().toISOString(),
          is_enabled: true,
        })
        .select("id")
        .single();

      if (connErr || !conn) {
        console.error("Failed to insert Outlook calendar connection:", connErr?.message);
        return buildCalendarRedirect(redirectBase, "outlook-error");
      }

      const { error: tokErr } = await admin.from("calendar_tokens").upsert({
        connection_id: conn.id,
        user_id: stateRow.user_id,
        provider: "outlook",
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token ?? null,
        expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      });
      if (tokErr) {
        console.error("Failed to upsert Outlook calendar token:", tokErr.message);
        return buildCalendarRedirect(redirectBase, "outlook-error");
      }

      await fetchAndStoreOutlookEvents(
        admin,
        stateRow.user_id,
        conn.id,
        cal.id,
        tokens.access_token
      );
    }

    return buildCalendarRedirect(redirectBase, "outlook-connected");
  }

  // Authenticated POST actions
  if (req.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405);
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ ok: false, error: "Missing authorization header" }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();
  if (authError || !user) return json({ ok: false, error: "Unauthorized" }, 401);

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
          "Microsoft OAuth credentials are not configured yet. Add MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in Supabase Edge Function Secrets.",
      });
    }

    const safeRedirect = validateRedirectUrl(body.redirectTo);
    if (!safeRedirect) {
      return json({ ok: false, error: "Invalid redirect URL." }, 400);
    }

    const state = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
    const { error: insertErr } = await admin.from("oauth_states").insert({
      state,
      user_id: user.id,
      provider: "outlook",
      redirect_to: safeRedirect,
    });
    if (insertErr) {
      console.error("Failed to persist oauth_states:", insertErr.message);
      return json({ ok: false, error: "Failed to start OAuth session." }, 500);
    }

    const authUrl = new URL(
      `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/authorize`
    );
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", callbackUrl);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("response_mode", "query");
    authUrl.searchParams.set(
      "scope",
      "openid profile email offline_access Calendars.Read Calendars.ReadWrite"
    );
    authUrl.searchParams.set("state", state);

    return json({ ok: true, configured: true, url: authUrl.toString() });
  }

  if (body.action === "list-calendars") {
    const tokenInfo = await getValidOutlookToken(admin, user.id, clientId, clientSecret, tenantId);
    if (!tokenInfo) {
      return json({
        ok: false,
        error: "No active Outlook token found. Connect Microsoft Outlook first.",
      });
    }
    const calRes = await fetch("https://graph.microsoft.com/v1.0/me/calendars", {
      headers: { Authorization: `Bearer ${tokenInfo.accessToken}` },
    });
    if (!calRes.ok) {
      return json({ ok: false, error: "Could not load your Outlook calendars." }, 502);
    }
    const calList = (await calRes.json()) as {
      value?: Array<{
        id: string;
        name?: string;
        hexColor?: string;
        isDefaultCalendar?: boolean;
        canEdit?: boolean;
      }>;
    };

    const { data: existingConns } = await admin
      .from("calendar_connections")
      .select("id, external_calendar_id, is_enabled")
      .eq("user_id", user.id)
      .eq("provider", "outlook");

    const connById = new Map<string, { id: string; isEnabled: boolean }>();
    for (const c of existingConns ?? []) {
      connById.set(c.external_calendar_id, { id: c.id, isEnabled: Boolean(c.is_enabled) });
    }

    const calendars = (calList.value ?? []).map((cal) => {
      const match = connById.get(cal.id);
      return {
        id: cal.id,
        summary: cal.name || "Outlook Calendar",
        backgroundColor: cal.hexColor || "#0EA5E9",
        primary: Boolean(cal.isDefaultCalendar),
        accessRole: cal.canEdit ? "writer" : "reader",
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

    const { data: allConns } = await admin
      .from("calendar_connections")
      .select("id, external_calendar_id, is_enabled")
      .eq("user_id", user.id)
      .eq("provider", "outlook");

    const existing = (allConns ?? []).find((c) => c.external_calendar_id === body.calendarId);
    if (!enabled) {
      if (!existing) return json({ ok: true, syncedCount: 0 });
      if ((allConns ?? []).length <= 1) {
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

    const tokenInfo = await getValidOutlookToken(admin, user.id, clientId, clientSecret, tenantId);
    if (!tokenInfo) {
      return json({ ok: false, error: "No active Outlook token found. Reconnect first." });
    }

    let connectionId = existing?.id as string | undefined;
    if (connectionId) {
      await admin
        .from("calendar_connections")
        .update({
          is_enabled: true,
          display_name: body.summary || "Outlook Calendar",
          color: body.color || "#0EA5E9",
          last_synced_at: new Date().toISOString(),
        })
        .eq("id", connectionId)
        .eq("user_id", user.id);
    } else {
      const { data: inserted, error: insErr } = await admin
        .from("calendar_connections")
        .insert({
          user_id: user.id,
          provider: "outlook",
          external_calendar_id: body.calendarId,
          display_name: body.summary || "Outlook Calendar",
          color: body.color || "#0EA5E9",
          sync_direction: "read",
          last_synced_at: new Date().toISOString(),
          is_enabled: true,
        })
        .select("id")
        .single();
      if (insErr || !inserted) {
        console.error("Failed to add Outlook calendar:", insErr?.message);
        return json({ ok: false, error: "Failed to add calendar." }, 500);
      }
      connectionId = inserted.id;
    }

    await admin.from("calendar_tokens").upsert({
      connection_id: connectionId,
      user_id: user.id,
      provider: "outlook",
      access_token: tokenInfo.accessToken,
      refresh_token: tokenInfo.refreshToken,
      expires_at: tokenInfo.expiresAt,
      updated_at: new Date().toISOString(),
    });

    const syncedCount = await fetchAndStoreOutlookEvents(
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
      .eq("provider", "outlook");
    if (updErr) {
      console.error("Failed to update Outlook sync direction:", updErr.message);
      return json({ ok: false, error: "Failed to update sync direction." }, 500);
    }
    return json({ ok: true });
  }

  if (body.action === "push-block") {
    if (!body.blockId) return json({ ok: false, error: "blockId required" }, 400);
    const tokenInfo = await getValidOutlookToken(admin, user.id, clientId, clientSecret, tenantId);
    if (!tokenInfo) return json({ ok: false, error: "No active Outlook connection found." });

    const { data: blockRow } = await admin
      .from("time_blocks")
      .select("id, external_event_id, external_connection_id, title, notes, start_at, end_at")
      .eq("id", body.blockId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!blockRow) {
      return json({ ok: false, error: "Time block not found. Sync your planner first." }, 404);
    }

    const { data: cList } = await admin
      .from("calendar_connections")
      .select("id, external_calendar_id, sync_direction")
      .eq("user_id", user.id)
      .eq("provider", "outlook")
      .eq("is_enabled", true);

    const targetConn =
      (cList ?? []).find((c) => c.id === (body.connectionId ?? blockRow?.external_connection_id)) ??
      (cList ?? []).find((c) => c.sync_direction === "two_way") ??
      (cList ?? [])[0] ??
      null;
    if (!targetConn) return json({ ok: false, error: "Enable an Outlook Calendar first." });

    const existingEventId = blockRow?.external_event_id as string | null | undefined;
    const baseUrl = `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(
      targetConn.external_calendar_id
    )}/events`;

    if (body.deleteExternal) {
      if (existingEventId) {
        await fetch(`https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(existingEventId)}`, {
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

    const startIso = parseValidIso(body.startIso || (blockRow.start_at as string));
    const endIso = parseValidIso(body.endIso || (blockRow.end_at as string));
    if (!startIso || !endIso || Date.parse(endIso) <= Date.parse(startIso)) {
      return json({ ok: false, error: "Valid startIso and endIso (end after start) are required." }, 400);
    }
    const eventPayload = {
      subject: body.title || (blockRow.title as string) || "Slate Focus Block",
      body: {
        contentType: "text",
        content: body.notes ?? (blockRow.notes as string | null) ?? "Synced from Slate",
      },
      start: { dateTime: startIso.replace("Z", ""), timeZone: "UTC" },
      end: { dateTime: endIso.replace("Z", ""), timeZone: "UTC" },
    };

    const mRes = await fetch(
      existingEventId
        ? `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(existingEventId)}`
        : baseUrl,
      {
        method: existingEventId ? "PATCH" : "POST",
        headers: {
          Authorization: `Bearer ${tokenInfo.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventPayload),
      }
    );

    if (!mRes.ok) {
      const errBody = await mRes.text().catch(() => "");
      console.error("Outlook event push failed:", mRes.status, errBody);
      return json({ ok: false, error: `Outlook rejected event (${mRes.status}).` }, 502);
    }

    const saved = (await mRes.json()) as { id: string };
    await admin
      .from("time_blocks")
      .update({
        external_event_id: saved.id,
        external_connection_id: targetConn.id,
      })
      .eq("id", body.blockId)
      .eq("user_id", user.id);

    await admin
      .from("external_calendar_events")
      .delete()
      .eq("connection_id", targetConn.id)
      .eq("external_event_id", saved.id);

    return json({ ok: true, externalEventId: saved.id, connectionId: targetConn.id });
  }

  if (body.action === "disconnect") {
    if (!body.connectionId) return json({ ok: false, error: "connectionId required" }, 400);
    await admin
      .from("calendar_connections")
      .delete()
      .eq("id", body.connectionId)
      .eq("user_id", user.id);
    return json({ ok: true });
  }

  // action === "sync"
  const { data: conns } = await admin
    .from("calendar_connections")
    .select("id, external_calendar_id")
    .eq("user_id", user.id)
    .eq("provider", "outlook")
    .eq("is_enabled", true);

  const tokenInfo = await getValidOutlookToken(admin, user.id, clientId, clientSecret, tenantId);
  if (!tokenInfo) return json({ ok: true, syncedCount: 0 });

  let syncedCount = 0;
  for (const conn of conns ?? []) {
    syncedCount += await fetchAndStoreOutlookEvents(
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
