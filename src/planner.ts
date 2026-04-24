import type { DraftIntentKind, EventDraft, ParseOptions } from "./intent.js";
import { addMinutes, getZonedDateParts, localDateTimeToUtcIso } from "./time.js";

const WEEKDAY_MAP = new Map<string, number>([
  ["sunday", 0],
  ["monday", 1],
  ["tuesday", 2],
  ["wednesday", 3],
  ["thursday", 4],
  ["friday", 5],
  ["saturday", 6]
]);

const PART_OF_DAY_HOURS = {
  morning: 9,
  afternoon: 14,
  evening: 18,
  tonight: 19,
  lunch: 12,
  breakfast: 9,
  dinner: 18,
  coffee: 10,
  noon: 12,
  midnight: 0
} as const;

const STOP_PHRASES = [
  /^(please\s+)?(set up|schedule|book|plan|create|add)\s+/i,
  /^(please\s+)?remind me to\s+/i,
  /\bnext (monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,
  /\b(today|tomorrow|tonight|this weekend|next week)\b/gi,
  /\b(at|around)\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/gi,
  /\b(at|around)\s+(noon|midnight|morning|afternoon|evening|tonight)\b/gi,
  /\b(noon|midnight|morning|afternoon|evening|tonight)\b/gi,
  /\bsometime\b/gi,
  /\bfor\s+\d+\s*(minutes?|hours?|mins?|hrs?)\b/gi,
  /\b\d+\s*(minutes?|hours?|mins?|hrs?)\b/gi
];

function titleCase(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b([a-z])/g, (match) => match.toUpperCase());
}

function getWeekdayDelta(currentDow: number, targetDow: number, nextOnly: boolean) {
  let delta = (targetDow - currentDow + 7) % 7;
  if (delta === 0) {
    delta = nextOnly ? 7 : 0;
  } else if (nextOnly) {
    delta += 7;
  }
  return delta;
}

function clampToWorkHours(hour: number, defaults: ParseOptions["defaults"]) {
  return Math.min(Math.max(hour, defaults.workDayStartHour), defaults.workDayEndHour - 1);
}

function addDaysToLocalParts(parts: { year: number; month: number; day: number }, days: number) {
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days, 0, 0, 0));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate()
  };
}

function getLocalDatePartsFromDate(date: Date, timeZone: string) {
  const parts = getZonedDateParts(date, timeZone);
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day
  };
}

function parseDurationMinutes(request: string, kind: DraftIntentKind, defaults: ParseOptions["defaults"]) {
  const lower = request.toLowerCase();
  const explicit = lower.match(/\b(?:for|lasting|duration of)\s+(\d+)\s*(minutes?|mins?|hours?|hrs?)\b/);
  if (explicit) {
    const amount = Number(explicit[1]);
    return /hour|hr/.test(explicit[2]) ? amount * 60 : amount;
  }

  if (/\ban hour\b/.test(lower)) {
    return 60;
  }

  if (/\bhalf an hour\b/.test(lower) || /\b30 minutes?\b/.test(lower)) {
    return 30;
  }

  if (kind === "focus_block") {
    return defaults.defaultFocusMinutes;
  }

  if (kind === "reminder") {
    return defaults.defaultReminderMinutes;
  }

  if (kind === "task") {
    return defaults.defaultTaskMinutes;
  }

  return defaults.defaultMeetingMinutes;
}

function parseKind(request: string): DraftIntentKind {
  const lower = request.toLowerCase();
  if (/\bremind\b/.test(lower) || /\breminder\b/.test(lower)) {
    return "reminder";
  }
  if (
    lower.includes("focus") ||
    lower.includes("deep work") ||
    lower.includes("block off") ||
    lower.includes("heads down") ||
    lower.includes("no meeting")
  ) {
    return "focus_block";
  }
  if (
    /\b(with|meet(?:ing)? with|sync with)\b/.test(lower) ||
    /\b(meet|meeting|lunch|coffee|dinner|breakfast|call)\b/.test(lower)
  ) {
    return "event";
  }
  if (
    lower.includes("task") ||
    lower.startsWith("todo") ||
    lower.includes("follow up") ||
    lower.includes("to do") ||
    /\b(call|email|send|pay|file|submit|pick up|pick)\b/.test(lower)
  ) {
    return "task";
  }
  return "event";
}

function parseTimeOfDay(
  request: string,
  defaults: ParseOptions["defaults"]
): { hour: number; minute: number } | undefined {
  const lower = request.toLowerCase();
  const explicit = lower.match(/\b(?:at|around|from)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (explicit) {
    let hour = Number(explicit[1]);
    const minute = Number(explicit[2] ?? "0");
    const meridiem = explicit[3];
    if (meridiem === "pm" && hour < 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
    if (!meridiem) {
      const eveningContext = /\b(watch|watching|movie|show|dinner|evening|tonight|night|game|after work)\b/.test(lower);
      const morningContext = /\b(morning|breakfast)\b/.test(lower);
      if (morningContext && hour < 12) {
        return { hour, minute };
      }
      if (eveningContext && hour < 12) {
        hour += 12;
      } else if (hour > 0 && hour < defaults.workDayStartHour) {
        hour += 12;
      }
    }
    return { hour, minute };
  }

  if (/\bnoon\b/.test(lower) || /\blunch\b/.test(lower)) return { hour: PART_OF_DAY_HOURS.noon, minute: 0 };
  if (/\bmidnight\b/.test(lower)) return { hour: PART_OF_DAY_HOURS.midnight, minute: 0 };
  if (/\bbreakfast\b/.test(lower) || /\bmorning\b/.test(lower)) {
    return { hour: clampToWorkHours(PART_OF_DAY_HOURS.morning, defaults), minute: 0 };
  }
  if (/\bafternoon\b/.test(lower)) return { hour: clampToWorkHours(PART_OF_DAY_HOURS.afternoon, defaults), minute: 0 };
  if (/\bevening\b/.test(lower) || /\bdinner\b/.test(lower)) {
    return { hour: clampToWorkHours(PART_OF_DAY_HOURS.evening, defaults), minute: 0 };
  }
  if (/\bcoffee\b/.test(lower)) return { hour: clampToWorkHours(PART_OF_DAY_HOURS.coffee, defaults), minute: 0 };
  if (/\btonight\b/.test(lower)) return { hour: clampToWorkHours(PART_OF_DAY_HOURS.tonight, defaults), minute: 0 };
  return undefined;
}

function parseDateOffset(request: string, now: Date, timeZone: string) {
  const lower = request.toLowerCase();
  const localNow = getZonedDateParts(now, timeZone);
  const currentDow = new Date(Date.UTC(localNow.year, localNow.month - 1, localNow.day)).getUTCDay();

  if (/\btoday\b/.test(lower)) {
    return 0;
  }
  if (/\btomorrow\b/.test(lower)) {
    return 1;
  }

  const nextWeekday = lower.match(/\bnext (monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  if (nextWeekday) {
    const target = WEEKDAY_MAP.get(nextWeekday[1]) ?? currentDow;
    const delta = getWeekdayDelta(currentDow, target, false);
    return delta === 0 ? 7 : delta;
  }

  const weekday = lower.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  if (weekday) {
    const target = WEEKDAY_MAP.get(weekday[1]) ?? currentDow;
    return getWeekdayDelta(currentDow, target, false);
  }

  if (/\bthis weekend\b/.test(lower)) {
    const saturdayDelta = getWeekdayDelta(currentDow, 6, false);
    return saturdayDelta === 0 ? 6 : saturdayDelta;
  }

  return undefined;
}

function extractAttendeeHints(request: string) {
  const hints = new Set<string>();
  const patterns = [
    /\b(?:with|meet(?:ing)? with|call(?:ing)? with|sync with)\s+([A-Za-z][\w.'-]*)/g,
    /\b([A-Za-z][\w.'-]*)\s+will be there too\b/g,
    /\b(?:invite|add)\s+([A-Za-z][\w.'-]*)\b/g
  ];

  for (const pattern of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(request))) {
      const value = match[1].trim();
      if (value) {
        hints.add(value);
      }
    }
  }

  return [...hints];
}

function normalizeAmbiguousHour(hour: number, meridiem: string | undefined, lower: string, defaults: ParseOptions["defaults"]) {
  let normalized = hour;
  if (meridiem === "pm" && normalized < 12) normalized += 12;
  if (meridiem === "am" && normalized === 12) normalized = 0;
  if (!meridiem) {
    const eveningContext = /\b(watch|watching|movie|show|dinner|evening|tonight|night|game|after work)\b/.test(lower);
    const morningContext = /\b(morning|breakfast)\b/.test(lower);

    if (morningContext && normalized < 12) {
      return normalized;
    }

    if (eveningContext && normalized < 12) {
      normalized += 12;
    } else if (normalized > 0 && normalized < defaults.workDayStartHour) {
      normalized += 12;
    }
  }
  return normalized;
}

function parseTimeWindow(request: string, defaults: ParseOptions["defaults"], startTime: string, timeZone: string) {
  const lower = request.toLowerCase();
  const betweenMatch = lower.match(/\b(?:from|between)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s+(?:and|to)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (!betweenMatch) {
    return undefined;
  }

  const start = {
    hour: normalizeAmbiguousHour(Number(betweenMatch[1]), betweenMatch[3], lower, defaults),
    minute: Number(betweenMatch[2] ?? "0")
  };
  const end = {
    hour: normalizeAmbiguousHour(Number(betweenMatch[4]), betweenMatch[6], lower, defaults),
    minute: Number(betweenMatch[5] ?? "0")
  };
  const zoneDate = getZonedDateParts(new Date(startTime), timeZone);
  return {
    startTime: localDateTimeToUtcIso({ year: zoneDate.year, month: zoneDate.month, day: zoneDate.day, hour: start.hour, minute: start.minute, second: 0 }, timeZone),
    endTime: localDateTimeToUtcIso({ year: zoneDate.year, month: zoneDate.month, day: zoneDate.day, hour: end.hour, minute: end.minute, second: 0 }, timeZone)
  };
}

function stripTitle(request: string) {
  let title = request;
  for (const pattern of STOP_PHRASES) {
    title = title.replace(pattern, " ");
  }

  title = title
    .replace(/\s+/g, " ")
    .replace(/\b(next|this|today|tomorrow|tonight)\b/gi, " ")
    .replace(/\b(at|around|from)\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/gi, " ")
    .replace(/\b(for|lasting|duration of)\s+\d+\s*(minutes?|mins?|hours?|hrs?)\b/gi, " ")
    .replace(/\b(at|around)\s+(noon|midnight|morning|afternoon|evening|tonight)\b/gi, " ")
    .replace(/\b(noon|midnight|morning|afternoon|evening|tonight)\b/gi, " ")
    .replace(/\bbetween\s+\d{1,2}(:\d{2})?\s*(am|pm)?\s+(?:and|to)\s+\d{1,2}(:\d{2})?\s*(am|pm)?\b/gi, " ")
    .replace(/\bbetween\b/gi, " ")
    .replace(/\b(and|to)\b/gi, " ")
    .replace(/\bbetween\b[\s\S]*?(?=(?:\bnext\b|\bthis\b|\btoday\b|\btomorrow\b|\btonight\b|$))/gi, " ")
    .replace(/[.,!?]+$/g, "")
    .trim();

  if (title.toLowerCase().startsWith("to ")) {
    title = title.slice(3);
  }

  if (!title) {
    return "Scheduled item";
  }

  return titleCase(title);
}

function deriveTitle(request: string, kind: DraftIntentKind, attendeeHints: string[]) {
  const lower = request.toLowerCase();

  const watchMatch = lower.match(/\bwatch(?:ing)?\s+([a-z0-9][\w'-]*(?:\s+[a-z0-9][\w'-]*)*)/i);
  if (watchMatch) {
    const rawWatch = watchMatch[1]
      .replace(/\b(with|next|today|tomorrow|tonight|at|around|from)\b.*/i, "")
      .replace(/[.,!?]+$/g, "")
      .trim();

    const normalizedWatch = rawWatch.toLowerCase();
    if (normalizedWatch.includes("movie") || normalizedWatch.includes("film")) {
      return "Movie";
    }
    if (normalizedWatch.includes("show") || normalizedWatch.includes("episode")) {
      return "Show";
    }

    const show = titleCase(rawWatch);
    if (show) {
      return show;
    }
  }

  const meetingMatch = lower.match(/\b(?:meet(?:ing)?|call|sync)\s+with\s+([a-z0-9][\w.'-]*(?:\s+[a-z0-9][\w.'-]*)*)/i);
  if (meetingMatch) {
    const subject = titleCase(meetingMatch[1].replace(/\b(next|today|tomorrow|tonight|at|around|from)\b.*/i, "").trim());
    if (subject) {
      if (attendeeHints.length) {
        return attendeeHints.map(titleCase).slice(0, 2).join(" & ");
      }
      return subject;
    }
  }

  if (kind === "focus_block") {
    return "Focus Block";
  }

  if (kind === "reminder") {
    return stripTitle(request);
  }

  return stripTitle(request);
}

function buildDescription(request: string, title: string, attendeeHints: string[]) {
  const lines = [`Original request: ${request}`, `Short title: ${title}`];
  if (attendeeHints.length) {
    lines.push(`Attendee hints: ${attendeeHints.map(titleCase).join(", ")}`);
  }
  return lines.join("\n");
}

function buildClarificationQuestions(draft: EventDraft, request: string) {
  const questions: string[] = [];
  if (!draft.startTime) {
    questions.push("What day should this happen?");
  }
  if (!draft.endTime) {
    questions.push("How long should it last?");
  }
  if (draft.kind === "event" && /(?:meeting|call|sync|invite)\b/i.test(request) && !draft.attendeeHints?.length) {
    questions.push("Who should be invited?");
  }
  if (/\bbetween\b/i.test(request)) {
    questions.push("Do you want me to use the start, end, or middle of that time range?");
  }
  return questions;
}

function getDefaultTimeFromWindow(request: string, defaults: ParseOptions["defaults"], kind: DraftIntentKind) {
  const lower = request.toLowerCase();
  if (/\bwatch\b/.test(lower) || /\b(movie|show|episode)\b/.test(lower)) {
    return { hour: clampToWorkHours(PART_OF_DAY_HOURS.afternoon, defaults), minute: 0 };
  }
  if (/\bbetween\b/.test(lower)) {
    return { hour: clampToWorkHours(PART_OF_DAY_HOURS.afternoon, defaults), minute: 0 };
  }
  if (/\bsometime\b/.test(lower) && /\bafternoon\b/.test(lower)) {
    return { hour: clampToWorkHours(PART_OF_DAY_HOURS.afternoon, defaults), minute: 0 };
  }
  if (/\bsometime\b/.test(lower) && /\bmorning\b/.test(lower)) {
    return { hour: clampToWorkHours(PART_OF_DAY_HOURS.morning, defaults), minute: 0 };
  }
  if (/\bsometime\b/.test(lower) && /\bevening\b/.test(lower)) {
    return { hour: clampToWorkHours(PART_OF_DAY_HOURS.evening, defaults), minute: 0 };
  }
  if (/\bsometime\b/.test(lower) && /\btomorrow\b/.test(lower)) {
    return { hour: clampToWorkHours(Math.min(defaults.workDayStartHour + 1, defaults.workDayEndHour - 1), defaults), minute: 0 };
  }
  if (/\bafternoon\b/.test(lower)) {
    return { hour: clampToWorkHours(PART_OF_DAY_HOURS.afternoon, defaults), minute: 0 };
  }
  return undefined;
}

function getDefaultStartTime(request: string, kind: DraftIntentKind, now: Date, timeZone: string, defaults: ParseOptions["defaults"]) {
  const localNow = getZonedDateParts(now, timeZone);
  const currentMinutes = localNow.hour * 60 + localNow.minute;

  const dateOffset = parseDateOffset(request, now, timeZone);
  const time = parseTimeOfDay(request, defaults) ?? getDefaultTimeFromWindow(request, defaults, kind);
  const hasExplicitDate = dateOffset !== undefined;
  const chosenTime =
    time ??
    (kind === "reminder"
      ? { hour: defaults.workDayStartHour, minute: 0 }
      : { hour: Math.min(defaults.workDayStartHour + 1, defaults.workDayEndHour - 1), minute: 0 });
  let dayOffset = dateOffset ?? 1;

  if (!hasExplicitDate && time && chosenTime.hour * 60 + chosenTime.minute <= currentMinutes) {
    dayOffset = 1;
  }

  const baseParts = addDaysToLocalParts(
    {
      year: localNow.year,
      month: localNow.month,
      day: localNow.day
    },
    dayOffset
  );

  return localDateTimeToUtcIso(
    {
      year: baseParts.year,
      month: baseParts.month,
      day: baseParts.day,
      hour: chosenTime.hour,
      minute: chosenTime.minute,
      second: 0
    },
    timeZone
  );
}

export function parseRequest(request: string, options: ParseOptions): EventDraft {
  const kind = parseKind(request);
  const timezone = options.timezone;
  const defaults = options.defaults;
  const now = options.now ?? new Date();
  const durationMinutes = parseDurationMinutes(request, kind, defaults);
  const attendeeHints = extractAttendeeHints(request);
  const title = deriveTitle(request, kind, attendeeHints);
  const description = buildDescription(request, title, attendeeHints);
  let startTime = getDefaultStartTime(request, kind, now, timezone, defaults);
  const timeWindow = parseTimeWindow(request, defaults, startTime, timezone);
  if (timeWindow) {
    startTime = timeWindow.startTime;
  }
  const endTime = timeWindow?.endTime ?? addMinutes(startTime, durationMinutes);

  const draft: EventDraft = {
    kind,
    title,
    startTime,
    endTime,
    durationMinutes,
    timezone,
    attendeeHints,
    description,
    confidence: 0.72,
    needsClarification: false,
    clarificationQuestions: []
  };

  if (timeWindow) {
    draft.timeWindow = timeWindow;
  }

  draft.clarificationQuestions = buildClarificationQuestions(draft, request);
  draft.needsClarification = draft.clarificationQuestions.length > 0;

  if (kind === "reminder" && !/\bremind\b/i.test(request)) {
    draft.notes = request;
  }

  if (kind === "task" && !draft.notes) {
    draft.notes = request;
  }

  return draft;
}
