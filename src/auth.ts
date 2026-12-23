import { AUTH_URL } from "./constants.js";

interface TokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

let cachedToken: string | null = null;
let tokenExpiresAt = 0;

export async function getAccessToken(signal: AbortSignal): Promise<string> {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt - 30_000) {
    return cachedToken;
  }

  const clientId = process.env.CONTABO_CLIENT_ID;
  const clientSecret = process.env.CONTABO_CLIENT_SECRET;
  const apiUser = process.env.CONTABO_API_USER;
  const apiPassword = process.env.CONTABO_API_PASSWORD;

  if (!clientId || !clientSecret || !apiUser || !apiPassword) {
    throw new Error(
      "Missing Contabo credentials. Set CONTABO_CLIENT_ID, CONTABO_CLIENT_SECRET, CONTABO_API_USER, and CONTABO_API_PASSWORD."
    );
  }

  const body = new URLSearchParams({
    grant_type: "password",
    client_id: clientId,
    client_secret: clientSecret,
    username: apiUser,
    password: apiPassword,
  });

  const response = await fetch(AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Authentication failed (HTTP ${response.status}). Check your Contabo API credentials at https://my.contabo.com/api/details. ${text}`
    );
  }

  const data = (await response.json()) as TokenResponse;
  cachedToken = data.access_token;
  tokenExpiresAt = now + data.expires_in * 1000;
  return cachedToken;
}
