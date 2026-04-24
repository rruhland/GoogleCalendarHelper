# ChatGPT Online Plan

The current setup is great for Codex and local workflows, but ChatGPT online needs a different integration shape.

## Short version

- Local Codex plugin: works on this machine only.
- ChatGPT online: needs a remote HTTPS service that ChatGPT can reach.
- Best match for the current scheduling logic: a remote MCP server.

## Best path

1. Keep the existing parser, validation, and calendar creation logic.
2. Add a remote transport for the MCP server.
   - The local CLI uses stdio.
   - ChatGPT needs a public MCP endpoint over SSE or streaming HTTP.
3. Deploy that endpoint somewhere public.
4. Connect it in ChatGPT Developer mode.
5. Use the app in chats, or build a Custom GPT that points at the same service.

## Tradeoffs

### Built-in Google Calendar connector

- Easiest way to get calendar actions in ordinary ChatGPT chats.
- Good for standard scheduling.
- Does not automatically give you the custom title shortening and vague-request logic from this repo.

### Custom remote MCP app

- Best match for this project.
- Reuses the same inference rules as the CLI.
- Can be tuned for concise titles, context clues, and safer event creation.
- Requires a hosted service and ChatGPT Developer mode.

### Custom GPT with Actions

- Useful if you want a dedicated “calendar assistant” chat experience.
- Also requires a public API and auth.
- Good when you want a curated entry point instead of attaching tools to each chat manually.

## What would change in this repo

- Add an HTTP/SSE MCP transport alongside the current stdio server.
- Add deployment config for the hosted service.
- Switch auth handling from local `.env` storage to hosted secrets or OAuth.
- Keep the current local CLI and Codex plugin as the fast local workflow.

