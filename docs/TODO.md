# Todo Lists

## Todo list A: Get to first event

- [x] Set up Node.js dependencies.
- [x] Add Google Calendar authentication.
- [x] Implement a draft event schema.
- [x] Build natural language parsing for title, date, time, and duration.
- [x] Show a preview of the event draft.
- [x] Create the calendar event after confirmation.

## Todo list B: Make vague requests feel natural

- [x] Add defaults for work hours and typical meeting length.
- [x] Support phrases like "sometime tomorrow afternoon".
- [x] Resolve relative dates like "next Friday" using the user's timezone.
- [x] Infer whether a request should be a meeting, reminder, or blocked task.
- [x] Add clarification prompts for missing attendees or date ranges.

## Todo list C: Quality and safety

- [x] Add validation for invalid or conflicting times.
- [x] Prevent accidental creation of events in the past unless explicitly requested.
- [x] Add logging for the final normalized event payload.
- [x] Add tests for parsing common vague prompts.
- [x] Document the auth setup and local environment variables.

## Todo list D: MCP parity

- [x] Add an MCP server entry point.
- [x] Share the same draft and validation pipeline between CLI and MCP.
- [x] Expose a planning tool and a create tool.
- [x] Document how to run the MCP server.
