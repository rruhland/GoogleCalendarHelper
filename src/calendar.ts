import { google } from "googleapis";
import { getAppEnv, getOAuthConfig } from "./env.js";

export interface CalendarEventInput {
  title: string;
  startTime: string;
  endTime: string;
  timezone: string;
  attendees?: string[];
  location?: string;
  notes?: string;
  description?: string;
}

export interface CalendarAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  refreshToken?: string;
}

export function createCalendarClient(auth: CalendarAuthConfig) {
  const oauth2Client = new google.auth.OAuth2(auth.clientId, auth.clientSecret, auth.redirectUri);

  if (auth.refreshToken) {
    oauth2Client.setCredentials({ refresh_token: auth.refreshToken });
  }

  return google.calendar({ version: "v3", auth: oauth2Client });
}

export function createAuthenticatedCalendarClient() {
  const env = getOAuthConfig();
  if (!env.GOOGLE_REFRESH_TOKEN) {
    throw new Error("Missing GOOGLE_REFRESH_TOKEN. Run `npm run dev -- auth` first.");
  }

  return createCalendarClient({
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    redirectUri: env.GOOGLE_REDIRECT_URI,
    refreshToken: env.GOOGLE_REFRESH_TOKEN
  });
}

export async function createCalendarEvent(
  calendarClient: ReturnType<typeof createCalendarClient>,
  input: CalendarEventInput
) {
  const response = await calendarClient.events.insert({
    calendarId: "primary",
    requestBody: {
      summary: input.title,
      description: input.description ?? input.notes,
      location: input.location,
      start: {
        dateTime: input.startTime,
        timeZone: input.timezone
      },
      end: {
        dateTime: input.endTime,
        timeZone: input.timezone
      },
      attendees: input.attendees?.map((email) => ({ email }))
    }
  });

  return response.data;
}
