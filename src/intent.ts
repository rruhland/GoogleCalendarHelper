export type DraftIntentKind = "event" | "task" | "reminder" | "focus_block";

export interface SchedulingDefaults {
  workDayStartHour: number;
  workDayEndHour: number;
  defaultMeetingMinutes: number;
  defaultReminderMinutes: number;
  defaultTaskMinutes: number;
  defaultFocusMinutes: number;
}

export interface EventDraft {
  kind: DraftIntentKind;
  title: string;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  timezone?: string;
  attendees?: string[];
  attendeeHints?: string[];
  location?: string;
  notes?: string;
  description?: string;
  recurrence?: string;
  timeWindow?: {
    startTime: string;
    endTime: string;
  };
  confidence: number;
  needsClarification: boolean;
  clarificationQuestions: string[];
}

export function createEmptyDraft(kind: DraftIntentKind, title: string): EventDraft {
  return {
    kind,
    title,
    confidence: 0,
    needsClarification: true,
    clarificationQuestions: []
  };
}

export interface ParseOptions {
  timezone: string;
  now?: Date;
  defaults: SchedulingDefaults;
}
