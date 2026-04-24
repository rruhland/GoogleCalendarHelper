import fs from "node:fs";
import path from "node:path";
export interface AppEnv {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI: string;
  GOOGLE_REFRESH_TOKEN?: string;
  DEFAULT_TIMEZONE: string;
  WORK_DAY_START_HOUR: number;
  WORK_DAY_END_HOUR: number;
  DEFAULT_MEETING_MINUTES: number;
  DEFAULT_REMINDER_MINUTES: number;
  DEFAULT_TASK_MINUTES: number;
  DEFAULT_FOCUS_MINUTES: number;
}

function readIntEnv(name: string, fallback: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function getAppEnv() {
  return {
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:3000/oauth2callback",
    GOOGLE_REFRESH_TOKEN: process.env.GOOGLE_REFRESH_TOKEN,
    DEFAULT_TIMEZONE: process.env.DEFAULT_TIMEZONE ?? "America/Chicago",
    WORK_DAY_START_HOUR: readIntEnv("WORK_DAY_START_HOUR", 9),
    WORK_DAY_END_HOUR: readIntEnv("WORK_DAY_END_HOUR", 17),
    DEFAULT_MEETING_MINUTES: readIntEnv("DEFAULT_MEETING_MINUTES", 60),
    DEFAULT_REMINDER_MINUTES: readIntEnv("DEFAULT_REMINDER_MINUTES", 15),
    DEFAULT_TASK_MINUTES: readIntEnv("DEFAULT_TASK_MINUTES", 30),
    DEFAULT_FOCUS_MINUTES: readIntEnv("DEFAULT_FOCUS_MINUTES", 90)
  };
}

export function getOAuthConfig() {
  const env = getAppEnv();
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required for Google OAuth.");
  }

  return {
    GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI: env.GOOGLE_REDIRECT_URI,
    GOOGLE_REFRESH_TOKEN: env.GOOGLE_REFRESH_TOKEN
  };
}

export function getEnvPath() {
  return path.resolve(process.cwd(), ".env");
}

export function upsertEnvValue(key: string, value: string) {
  const envPath = getEnvPath();
  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  const lines = existing.split(/\r?\n/).filter((line) => line.length > 0 && !line.startsWith(`${key}=`));
  lines.push(`${key}=${value}`);
  fs.writeFileSync(envPath, `${lines.join("\n")}\n`, "utf8");
}
