import type { EventDraft } from "./intent.js";

export interface ValidationIssue {
  severity: "error" | "warning";
  message: string;
}

const PAST_INTENT_PATTERNS = [
  /\byesterday\b/i,
  /\bbackfill\b/i,
  /\bretroactive(?:ly)?\b/i,
  /\brecord(?:ed)?\b/i,
  /\blog(?:ged)?\b/i,
  /\bhappened\b/i,
  /\bpast\b/i,
  /\bearlier\b/i,
  /\bprevious\b/i,
  /\blast\s+\w+\b/i,
  /\bago\b/i
];

export function isExplicitPastRequest(request: string) {
  return PAST_INTENT_PATTERNS.some((pattern) => pattern.test(request));
}

export function validateDraft(request: string, draft: EventDraft, now = new Date()): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const start = draft.startTime ? new Date(draft.startTime) : undefined;
  const end = draft.endTime ? new Date(draft.endTime) : undefined;

  if (!start || Number.isNaN(start.getTime())) {
    issues.push({ severity: "error", message: "The event does not have a valid start time." });
  }

  if (!end || Number.isNaN(end.getTime())) {
    issues.push({ severity: "error", message: "The event does not have a valid end time." });
  }

  if (start && end && end.getTime() <= start.getTime()) {
    issues.push({ severity: "error", message: "The event end time must be after the start time." });
  }

  if (draft.timeWindow) {
    const windowStart = new Date(draft.timeWindow.startTime);
    const windowEnd = new Date(draft.timeWindow.endTime);
    if (windowEnd.getTime() <= windowStart.getTime()) {
      issues.push({ severity: "error", message: "The detected time range is invalid because the end comes before the start." });
    }
  }

  if (start && !Number.isNaN(start.getTime()) && start.getTime() < now.getTime() && !isExplicitPastRequest(request)) {
    issues.push({
      severity: "error",
      message: "The proposed time is in the past. If you really want a past event, say so explicitly."
    });
  }

  if (draft.needsClarification) {
    issues.push({
      severity: "warning",
      message: `The draft still needs clarification: ${draft.clarificationQuestions.join(" ")}`
    });
  }

  return issues;
}

