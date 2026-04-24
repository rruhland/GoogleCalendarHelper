import dotenv from "dotenv";
import path from "node:path";
import * as z from "zod/v4";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createAuthenticatedCalendarClient, createCalendarEvent } from "./calendar.js";
import {
  buildCalendarEventInput,
  buildDraftContext,
  buildNormalizedPayload,
  formatDraftSummary,
  type DraftContext
} from "./workflow.js";

dotenv.config({
  path: process.env.GOOGLE_CAL_HELPER_ENV_PATH ?? path.resolve(process.cwd(), ".env")
});

const mcpServer = new McpServer({
  name: "google-calendar-helper",
  version: "0.1.0"
});

function renderResultSummary(context: DraftContext) {
  const lines = [
    formatDraftSummary(context),
    "",
    "Normalized payload:",
    JSON.stringify(buildNormalizedPayload(context), null, 2)
  ];

  return lines.join("\n");
}

function toDraftDetails(context: DraftContext) {
  const normalizedPayload = buildNormalizedPayload(context);
  return {
    request: {
      kind: context.draft.kind,
      title: context.draft.title,
      startTime: context.draft.startTime,
      endTime: context.draft.endTime,
      timezone: context.draft.timezone ?? context.env.DEFAULT_TIMEZONE,
      durationMinutes: context.draft.durationMinutes,
      attendeeHints: context.draft.attendeeHints,
      notes: context.draft.notes,
      description: context.draft.description,
      timeWindow: context.draft.timeWindow,
      confidence: context.draft.confidence,
      needsClarification: context.draft.needsClarification,
      clarificationQuestions: context.draft.clarificationQuestions
    },
    normalizedPayload,
    validationIssues: context.validationIssues,
    canCreate: !context.validationIssues.some((issue) => issue.severity === "error")
  };
}

mcpServer.registerTool(
  "plan_event",
  {
    description: "Turn a vague scheduling request into a concrete event draft using the same rules as the CLI.",
    inputSchema: {
      request: z.string().min(1).describe("Natural-language scheduling request")
    }
  },
  async ({ request }) => {
    const context = buildDraftContext(request);
    const result = toDraftDetails(context);

    return {
      content: [
        {
          type: "text",
          text: renderResultSummary(context)
        }
      ],
      structuredContent: {
        action: "plan_event",
        ...result
      }
    };
  }
);

mcpServer.registerTool(
  "create_event",
  {
    description: "Create a Google Calendar event from a vague request using the same inference and validation rules as the CLI.",
    inputSchema: {
      request: z.string().min(1).describe("Natural-language scheduling request")
    }
  },
  async ({ request }) => {
    const context = buildDraftContext(request);
    const result = toDraftDetails(context);
    const errors = context.validationIssues.filter((issue) => issue.severity === "error");

    if (errors.length) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: [
              formatDraftSummary(context),
              "",
              "I couldn't create this event because:",
              ...errors.map((issue) => `- ${issue.message}`)
            ].join("\n")
          }
        ],
        structuredContent: {
          action: "create_event",
          ...result,
          created: false
        }
      };
    }

    const calendarClient = createAuthenticatedCalendarClient();
    const created = await createCalendarEvent(calendarClient, buildCalendarEventInput(context));

    return {
      content: [
        {
          type: "text",
          text: [
            formatDraftSummary(context),
            "",
            "Created Google Calendar event:",
            created.htmlLink ?? "(no link returned)"
          ].join("\n")
        }
      ],
      structuredContent: {
        action: "create_event",
        ...result,
        created: true,
        createdEvent: {
          id: created.id,
          htmlLink: created.htmlLink,
          summary: created.summary,
          start: created.start,
          end: created.end
        }
      }
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await mcpServer.connect(transport);
}

main().catch((error) => {
  process.stderr.write(`MCP server error: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
