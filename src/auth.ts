import http from "node:http";
import { URL } from "node:url";
import { google } from "googleapis";
import { getOAuthConfig, upsertEnvValue } from "./env.js";

const GOOGLE_SCOPE = ["https://www.googleapis.com/auth/calendar.events"];

function createOAuthClient() {
  const env = getOAuthConfig();
  return new google.auth.OAuth2(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_REDIRECT_URI);
}

function isLoopbackRedirect(redirectUri: string) {
  try {
    const url = new URL(redirectUri);
    return url.hostname === "localhost" || url.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

async function waitForCodeFromLoopback(redirectUri: string) {
  const url = new URL(redirectUri);

  return await new Promise<string>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const requestUrl = new URL(req.url ?? "/", `http://${req.headers.host ?? url.host}`);
      if (requestUrl.pathname !== url.pathname) {
        res.statusCode = 404;
        res.end("Not found");
        return;
      }

      const code = requestUrl.searchParams.get("code");
      const error = requestUrl.searchParams.get("error");

      if (error) {
        res.statusCode = 400;
        res.end(`OAuth failed: ${error}`);
        server.close();
        reject(new Error(`OAuth failed: ${error}`));
        return;
      }

      if (!code) {
        res.statusCode = 400;
        res.end("Missing code");
        return;
      }

      res.statusCode = 200;
      res.setHeader("Content-Type", "text/plain");
      res.end("Authentication complete. You can close this tab.");
      server.close();
      resolve(code);
    });

    server.listen(url.port ? Number(url.port) : 3000, url.hostname, () => {
      console.log(`Listening for OAuth callback on ${redirectUri}`);
    });

    server.on("error", reject);
  });
}

export async function authenticateGoogleCalendar() {
  const env = getOAuthConfig();
  const oauth2Client = createOAuthClient();
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_SCOPE
  });

  console.log("Open this URL in your browser:");
  console.log(authUrl);

  let code: string;
  if (isLoopbackRedirect(env.GOOGLE_REDIRECT_URI)) {
    code = await waitForCodeFromLoopback(env.GOOGLE_REDIRECT_URI);
  } else {
    throw new Error(
      "GOOGLE_REDIRECT_URI must point to a localhost callback for this starter. Use something like http://localhost:3000/oauth2callback."
    );
  }

  const { tokens } = await oauth2Client.getToken(code);
  const refreshToken = tokens.refresh_token;

  if (!refreshToken) {
    throw new Error("Google did not return a refresh token. Re-run auth after revoking the app and approving consent.");
  }

  upsertEnvValue("GOOGLE_REFRESH_TOKEN", refreshToken);
  console.log("Saved GOOGLE_REFRESH_TOKEN to .env");
}
