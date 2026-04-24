# Google Calendar Helper

This project is the starting point for a Codex-friendly Google Calendar workflow.

The goal is simple:
- accept a vague request like "set up lunch with Maya next week"
- turn it into a concrete event draft
- confirm the important details
- create the calendar event safely

## Recommended approach

The best version of this tool should work in two stages:

1. Understand intent.
   - Convert natural language into a structured draft.
   - Capture title, time, duration, attendees, location, reminders, and recurrence.
2. Create with confirmation.
   - Show a proposed event before writing anything.
   - Let Codex or the user approve or edit it.

That keeps the experience intuitive without making risky guesses.

## What this starter includes

- A TypeScript CLI scaffold
- A calendar service layer placeholder
- Intent parsing types and a draft model
- A project roadmap and todo lists

## Next setup steps

1. Install Node.js dependencies.
2. Add Google OAuth credentials or a service account flow.
3. Implement a draft planner that can resolve vague language.
4. Wire the planner to Google Calendar event creation.

## Environment

Copy `.env.example` to `.env` and fill in:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`
- `GOOGLE_REFRESH_TOKEN`
- `DEFAULT_TIMEZONE`
- Optional defaults for work hours and meeting lengths

## Testing

```bash
npm run test
```

The tests cover draft parsing, time inference, and validation rules for past or conflicting times.

## Project commands

```bash
npm run dev -- auth
npm install
npm run dev -- create "Lunch with Maya next Thursday around noon"
```

## MCP server

The project now exposes the same scheduling rules through an MCP server so a chat client can plan or create calendar events directly.

```bash
npm run mcp
```

Available tools:
- `plan_event` - return the inferred draft, validation notes, and normalized payload
- `create_event` - create the event with the same rules and validation as the CLI

The MCP server uses the same parsing, title shortening, vague-time inference, and safety checks as the CLI. It expects the Google OAuth environment variables to already be set up if you want to create events.

### Remote deployment note

If you want other AI clients to use the same scheduling brain later, this MCP server is the place to start.

What would change for a hosted version:
- swap the current stdio transport for a public HTTP or SSE transport
- move secrets out of local `.env` files and into hosted secret storage
- add an auth layer so only your agents can create or update events
- keep the same shared planner and validation code so behavior stays consistent

That path is not required for the local Codex setup, but it is the right foundation if you later want Claude, ChatGPT, or another agent to talk to the same calendar workflow.

## Codex plugin

A home-local Codex plugin is registered at:

- [plugin manifest](C:/Users/rruhl/plugins/google-calendar-helper/.codex-plugin/plugin.json)
- [MCP launcher](C:/Users/rruhl/plugins/google-calendar-helper/.mcp.json)
- [local marketplace](C:/Users/rruhl/.agents/plugins/marketplace.json)

That makes the assistant available across Codex chats on this machine, not just inside this repo.

To re-install it later, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-home-codex-plugin.ps1
```

For ChatGPT online, see [docs/CHATGPT_ONLINE.md](/C:/Users/rruhl/Documents/Codex/GoogleCalendarHelper/docs/CHATGPT_ONLINE.md).

## Files to know

- `src/index.ts` - CLI entry point
- `src/mcp.ts` - MCP server entry point
- `src/intent.ts` - structured event draft types
- `src/calendar.ts` - Google Calendar API client layer
- `docs/ROADMAP.md` - practical build plan
- `docs/TODO.md` - task lists
