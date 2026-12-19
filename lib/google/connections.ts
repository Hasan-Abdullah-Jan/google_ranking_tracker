import "server-only";
import { decrypt, encrypt } from "@/lib/crypto";
import { FIXTURE_ACCESS_TOKEN, FIXTURE_REFRESH_TOKEN, gscFixturesEnabled } from "@/lib/google/mode";
import { TokenRevokedError, refreshAccessToken, revoke } from "@/lib/google/oauth";
import { listSites } from "@/lib/google/gsc";
import { usableSites } from "@/lib/google/sites";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Google connections and their encrypted refresh tokens. Tokens are written and read only through the admin
 * client (google_tokens has RLS on and no policies), and only after the caller's identity was checked.
 */

export class NoRefreshTokenError extends Error {
  constructor() {
    super("Google didn't return a refresh token and none is stored");
    this.name = "NoRefreshTokenError";
  }
}

export async function saveConnection({
  userId,
  email,
  scopes,
  refreshToken,
}: {
  userId: string;
  email: string;
  scopes: string[];
  refreshToken: string | null;
}): Promise<string> {
  const admin = createAdminClient();
  const { data: connection, error } = await admin
    .from("google_connections")
    .upsert({ user_id: userId, google_email: email, scopes, status: "active" }, { onConflict: "user_id,google_email" })
    .select("id")
    .single();
  if (error) throw new Error(`Could not save Google connection: ${error.message}`);

  if (refreshToken) {
    const { error: tokenError } = await admin
      .from("google_tokens")
      .upsert({ connection_id: connection.id, refresh_token_enc: encrypt(refreshToken), updated_at: new Date().toISOString() });
    if (tokenError) throw new Error(`Could not save Google token: ${tokenError.message}`);
  } else {
    // Reconnects can come back without a refresh token; keep the one we have.
    const { data: existing } = await admin.from("google_tokens").select("connection_id").eq("connection_id", connection.id).maybeSingle();
    if (!existing) throw new NoRefreshTokenError();
  }
  return connection.id;
}

/**
 * A short-lived access token for one job or request; never stored. A revoked grant marks the connection
 * `revoked` (the UI then asks the user to reconnect) and rethrows, so callers don't retry.
 */
export async function getAccessToken(connectionId: string): Promise<string> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("google_tokens").select("refresh_token_enc").eq("connection_id", connectionId).maybeSingle();
  if (error) throw new Error(`Could not load Google token: ${error.message}`);
  if (!data) throw new TokenRevokedError("No Google token stored for this connection");

  const refreshToken = decrypt(data.refresh_token_enc);
  if (refreshToken === FIXTURE_REFRESH_TOKEN) {
    if (!gscFixturesEnabled()) throw new TokenRevokedError("Fixture connection used outside fixture mode");
    return FIXTURE_ACCESS_TOKEN;
  }
  try {
    return await refreshAccessToken(refreshToken);
  } catch (err) {
    if (err instanceof TokenRevokedError) {
      await admin.from("google_connections").update({ status: "revoked" }).eq("id", connectionId);
    }
    throw err;
  }
}

/** Revokes the grant at Google, then deletes the connection (its token goes with it; websites keep their data). */
export async function disconnect(userId: string, connectionId: string): Promise<void> {
  const admin = createAdminClient();
  const { data: connection } = await admin
    .from("google_connections")
    .select("id, google_tokens(refresh_token_enc)")
    .eq("id", connectionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!connection) return; // not theirs, or already gone

  const tokenRow = Array.isArray(connection.google_tokens) ? connection.google_tokens[0] : connection.google_tokens;
  if (tokenRow?.refresh_token_enc) {
    try {
      const token = decrypt(tokenRow.refresh_token_enc);
      if (token !== FIXTURE_REFRESH_TOKEN) await revoke(token);
    } catch (err) {
      // Still delete our copy: the user asked us to forget it.
      console.error("Google revoke failed", err instanceof Error ? err.message : err);
    }
  }
  const { error } = await admin.from("google_connections").delete().eq("id", connectionId).eq("user_id", userId);
  if (error) throw new Error(`Could not remove Google connection: ${error.message}`);
}

/**
 * After a (re)connect: websites whose connection was removed get this one back if its Google account can still
 * see their property, so their updates resume. Best effort: a failure leaves them paused, nothing worse.
 */
export async function relinkOrphanedWebsites(userId: string, connectionId: string): Promise<number> {
  const admin = createAdminClient();
  const { data: orphans } = await admin.from("websites").select("id, gsc_site_url").eq("user_id", userId).is("connection_id", null);
  if (!orphans?.length) return 0;
  try {
    const visible = new Set(usableSites(await listSites(await getAccessToken(connectionId))).map((s) => s.siteUrl));
    const ids = orphans.filter((w) => visible.has(w.gsc_site_url)).map((w) => w.id);
    if (ids.length === 0) return 0;
    const { error } = await admin.from("websites").update({ connection_id: connectionId }).in("id", ids).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return ids.length;
  } catch (err) {
    console.error("Relinking websites failed", err instanceof Error ? err.message : err);
    return 0;
  }
}
