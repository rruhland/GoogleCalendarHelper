# Roadmap

## Phase 1: MVP

- Build a CLI that takes natural language input.
- Convert vague language into a structured event draft.
- Confirm the draft before creating anything.
- Create a single Google Calendar event.

## Phase 2: Make it feel smart

- Infer common defaults from vague requests.
- Support reminders, locations, and attendees.
- Add recurrence for regular events and tasks.
- Add follow-up questions only when details are truly ambiguous.

## Phase 3: Durable workflow

- Save preferences like default meeting length and work hours.
- Add calendar lookup to avoid conflicts.
- Support task-like items as time blocks or reminders.
- Make the flow work from Codex chat and terminal with the same backend.

## Design principles

- Prefer safe defaults over hidden assumptions.
- Ask for clarification only when necessary.
- Show a preview before writing to calendar.
- Keep the output deterministic and easy to edit.

