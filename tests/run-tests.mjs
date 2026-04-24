import assert from "node:assert/strict";
import { parseRequest } from "../dist/planner.js";
import { buildDraftContext, buildNormalizedPayload, formatDraftSummary } from "../dist/workflow.js";
import { isExplicitPastRequest, validateDraft } from "../dist/validation.js";

const defaults = {
  workDayStartHour: 9,
  workDayEndHour: 17,
  defaultMeetingMinutes: 60,
  defaultReminderMinutes: 15,
  defaultTaskMinutes: 30,
  defaultFocusMinutes: 90
};

function runTest(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    throw error;
  }
}

runTest("shortens media requests and keeps the full context in the description", () => {
  const draft = parseRequest("watch a movie tomorrow", {
    timezone: "America/Chicago",
    now: new Date("2026-04-23T12:00:00.000Z"),
    defaults
  });

  assert.equal(draft.title, "Movie");
  assert.equal(draft.startTime, "2026-04-24T19:00:00.000Z");
  assert.ok(draft.description?.includes("watch a movie tomorrow"));
});

runTest("extracts attendees and keeps the show title short", () => {
  const draft = parseRequest("I'm meeting with jack next monday from 6 to 8, kyle will be there too. we're watching daredevil.", {
    timezone: "America/Chicago",
    now: new Date("2026-04-23T12:00:00.000Z"),
    defaults
  });

  assert.equal(draft.title, "Daredevil");
  assert.deepEqual(draft.attendeeHints, ["jack", "kyle"]);
  assert.equal(draft.startTime, "2026-04-27T23:00:00.000Z");
  assert.equal(draft.endTime, "2026-04-28T01:00:00.000Z");
  assert.ok(draft.description?.includes("Original request:"));
});

runTest("flags a past event unless the request is explicitly retroactive", () => {
  const request = "today at 1 pm";
  const now = new Date("2026-04-23T20:00:00.000Z");
  const draft = parseRequest(request, {
    timezone: "America/Chicago",
    now,
    defaults
  });

  const issues = validateDraft(request, draft, now);
  assert.equal(isExplicitPastRequest(request), false);
  assert.ok(issues.some((issue) => issue.message.includes("in the past")));
});

runTest("flags a reversed time window", () => {
  const request = "meet between 8 and 6 tomorrow";
  const now = new Date("2026-04-23T12:00:00.000Z");
  const draft = parseRequest(request, {
    timezone: "America/Chicago",
    now,
    defaults
  });

  const issues = validateDraft(request, draft, now);
  assert.ok(issues.some((issue) => issue.message.includes("end comes before the start")));
});

runTest("builds the same shared draft payload for CLI and MCP", () => {
  const context = buildDraftContext("watch a movie tomorrow", new Date("2026-04-23T12:00:00.000Z"));
  const payload = buildNormalizedPayload(context);

  assert.equal(payload.title, "Movie");
  assert.equal(payload.timezone, "America/Chicago");
  assert.ok(payload.description?.includes("watch a movie tomorrow"));
  assert.ok(formatDraftSummary(context).includes("Kind: event"));
  assert.ok(formatDraftSummary(context).includes("Title: Movie"));
});

console.log("All tests passed.");
