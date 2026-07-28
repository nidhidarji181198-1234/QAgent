/**
 * Zoho Projects uses OAuth 2.0, not a static API token like Jira/Azure/GitHub. Rather than
 * building a full interactive OAuth redirect flow, this follows Zoho's documented "Self Client"
 * pattern: the user generates a short-lived grant token once from the Zoho API Console, which we
 * immediately exchange for a long-lived refresh token (stored, encrypted) — from then on, a fresh
 * access token is requested from the refresh token on every call (Zoho access tokens expire hourly).
 */

interface ZohoAccountsDomain {
  /** e.g. "https://accounts.zoho.com" — varies by data center (zoho.eu, zoho.in, etc.) */
  accountsUrl: string;
}

export interface ZohoStoredCredentials extends ZohoAccountsDomain {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  portalId: string;
}

function apiDomainFor(accountsUrl: string): string {
  // Zoho's API domain mirrors the accounts domain's TLD (accounts.zoho.eu -> projects.zoho.eu).
  return accountsUrl.replace("accounts.zoho", "projects.zoho");
}

export async function exchangeGrantToken(params: {
  accountsUrl: string;
  clientId: string;
  clientSecret: string;
  grantToken: string;
}): Promise<{ refreshToken: string } | { error: string }> {
  try {
    const res = await fetch(
      `${params.accountsUrl.replace(/\/+$/, "")}/oauth/v2/token?` +
        new URLSearchParams({
          grant_type: "authorization_code",
          client_id: params.clientId,
          client_secret: params.clientSecret,
          code: params.grantToken,
        }),
      { method: "POST" },
    );
    const json = await res.json();
    if (!res.ok || !json.refresh_token) {
      return { error: json.error ?? "Zoho didn't return a refresh token — the grant token may have expired (they're valid for a few minutes only)." };
    }
    return { refreshToken: json.refresh_token };
  } catch (err) {
    return { error: (err as Error).message };
  }
}

async function getAccessToken(creds: ZohoStoredCredentials): Promise<string> {
  const res = await fetch(
    `${creds.accountsUrl.replace(/\/+$/, "")}/oauth/v2/token?` +
      new URLSearchParams({
        grant_type: "refresh_token",
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        refresh_token: creds.refreshToken,
      }),
    { method: "POST" },
  );
  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error("Zoho rejected the stored refresh token. Reconnect in Settings → Integrations.");
  }
  return json.access_token;
}

export async function validateZohoCredentials(creds: ZohoStoredCredentials): Promise<boolean> {
  try {
    const accessToken = await getAccessToken(creds);
    const res = await fetch(`${apiDomainFor(creds.accountsUrl)}/restapi/portal/${creds.portalId}/projects/`, {
      headers: { Authorization: `Zoho-oauthtoken ${accessToken}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createZohoBug(
  creds: ZohoStoredCredentials,
  projectId: string,
  params: { title: string; description: string },
): Promise<{ id: string; url: string }> {
  const accessToken = await getAccessToken(creds);
  const base = apiDomainFor(creds.accountsUrl);

  const res = await fetch(`${base}/restapi/portal/${creds.portalId}/projects/${projectId}/bugs/`, {
    method: "POST",
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ title: params.title, description: params.description }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error("Zoho rejected these credentials. Reconnect in Settings → Integrations.");
  }
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Zoho rejected the bug (${res.status}): ${errorBody.slice(0, 300)}`);
  }

  const json = await res.json();
  const bug = json.bugs?.[0];
  if (!bug) throw new Error("Zoho didn't return the created bug's details.");
  return {
    id: String(bug.id),
    url: `${creds.accountsUrl.replace("accounts.zoho", "projects.zoho").replace(/\/+$/, "")}/portal/${creds.portalId}/projects/${projectId}/bugs/${bug.id}/`,
  };
}
