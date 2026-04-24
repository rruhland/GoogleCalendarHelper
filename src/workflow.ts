import { getAppEnv, type AppEnv } from "./env.js";
import type { CalendarEventInput } from "./calendar.js";
import { parseRequest } from "./planner.js";
import type { EventDraft, SchedulingDefaults } from "./intent.js";
import { formatDateTime } from "./time.js";
import { validateDraft, type ValidationIssue } from "./validation.js";

export interface DraftContext {
  env: AppEnv;
  draft: EventDraft;
  validationIssues: ValidationIssue[];
}

export function getSchedulingDefaults(env: AppEnv): SchedulingDefaults {
  return {
    workDayStartHour: env.WORK_DAY_START_HOUR,
    workDayEndHour: env.WORK_DAY_END_HOUR,
    defaultMeetingMinutes: env.DEFAULT_MEETING_MINUTES,
    defaultReminderMinutes: env.DEFAULT_REMINDER_MINUTES,
    defaultTaskMinutes: env.DEFAULT_TASK_MINUTES,
    defaultFocusMinutes: env.DEFAULT_FOCUS_MINUTES
  };
}

export function buildDraftContext(request: string, now = new Date(), env = getAppEnv()): DraftContext {
  const draft = parseRequest(request, {
    timezone: env.DEFAULT_TIMEZONE,
    now,
    defaults: getSchedulingDefaults(env)
  });
  const validationIssues = validateDraft(request, draft, now);

  return { env, draft, validationIssues };
}

export interface NormalizedDraftPayload {
  title: string;
  startTime: string;
  endTime: string;
  timezone: string;
  notes?: string;
  description?: string;
  attendeeHints?: string[];
}

export function buildNormalizedPayload(context: DraftContext): NormalizedDraftPayload {
  return {
    title: context.draft.title,
    startTime: context.draft.startTime ?? "",
    endTime: context.draft.endTime ?? "",
    timezone: context.draft.timezone ?? context.env.DEFAULT_TIMEZONE,
    notes: context.draft.notes,
    description: context.draft.description,
    attendeeHints: context.draft.attendeeHints
  };
}

export function buildCalendarEventInput(context: DraftContext): CalendarEventInput {
  return {
    title: context.draft.title,
    startTime: context.draft.startTime ?? "",
    endTime: context.draft.endTime ?? "",
    timezone: context.draft.timezone ?? context.env.DEFAULT_TIMEZONE,
    notes: context.draft.notes,
    description: context.draft.description
  };
}

export function formatDraftSummary(context: DraftContext) {
  const { draft, validationIssues, env } = context;
  const timeZone = draft.timezone ?? env.DEFAULT_TIMEZONE;
  const lines = [
    `Kind: ${draft.kind}`,
    `Title: ${draft.title}`,
    `Start: ${draft.startTime ? formatDateTime(draft.startTime, timeZone) : "(missing)"}`,
    `End: ${draft.endTime ? formatDateTime(draft.endTime, timeZone) : "(missing)"}`,
    `Timezone: ${timeZone}`,
    `Duration: ${draft.durationMinutes ?? "(missing)"}`,
    `Confidence: ${Math.round(draft.confidence * 100)}%`
  ];

  if (draft.attendeeHints?.length) {
    lines.push(`Attendee hints: ${draft.attendeeHints.join(", ")}`);
  }

  if (draft.timeWindow) {
    lines.push(
      `Time window: ${formatDateTime(draft.timeWindow.startTime, timeZone)} to ${formatDateTime(draft.timeWindow.endTime, timeZone)}`
    );
  }

  if (draft.needsClarification) {
    lines.push(`Clarifications: ${draft.clarificationQuestions.join(" | ")}`);
  }

  if (validationIssues.length) {
    lines.push(
      `Validation: ${validationIssues.map((issue) => `${issue.severity.toUpperCase()}: ${issue.message}`).join(" | ")}`
    );
  }

  return lines.join("\n");
}
