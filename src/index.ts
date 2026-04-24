import "dotenv/config";
import { Command } from "commander";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { authenticateGoogleCalendar } from "./auth.js";
import { createAuthenticatedCalendarClient, createCalendarEvent } from "./calendar.js";
import { buildCalendarEventInput, buildDraftContext, buildNormalizedPayload, formatDraftSummary } from "./workflow.js";

const program = new Command();

program
  .name("google-calendar-helper")
  .description("Turn vague scheduling requests into concrete Google Calendar actions.")
  .version("0.1.0");

function printDraft(request: string) {
  const context = buildDraftContext(request);

  console.log("Proposed calendar item:");
  console.log(formatDraftSummary(context));

  return context;
}

program
  .command("auth")
  .description("Authenticate Google Calendar and store a refresh token in .env")
  .action(async () => {
    await authenticateGoogleCalendar();
  });

program
  .command("plan")
  .argument("<request>", "natural language scheduling request")
  .action((request: string) => {
    const { draft } = printDraft(request);
    console.log("");
    console.log(JSON.stringify(draft, null, 2));
  });

program
  .command("create")
  .argument("<request>", "natural language scheduling request")
  .option("--yes", "skip the confirmation prompt")
  .action(async (request: string, options: { yes?: boolean }) => {
    const context = printDraft(request);
    const { draft, validationIssues } = context;

    const errors = validationIssues.filter((issue) => issue.severity === "error");
    if (errors.length) {
      console.log("");
      console.log("I couldn't create this event because:");
      for (const issue of errors) {
        console.log(`- ${issue.message}`);
      }
      return;
    }

    if (draft.needsClarification) {
      console.log("");
      console.log("I can still create this, but I would want to confirm the details above first.");
    }

    if (!options.yes) {
      const rl = readline.createInterface({ input, output });
      const answer = (await rl.question("Create this event? [y/N] ")).trim().toLowerCase();
      rl.close();

      if (answer !== "y" && answer !== "yes") {
        console.log("Cancelled.");
        return;
      }
    }

    const normalizedPayload = buildNormalizedPayload(context);

    console.log("");
    console.log("Normalized payload:");
    console.log(JSON.stringify(normalizedPayload, null, 2));

    const calendarClient = createAuthenticatedCalendarClient();
    const created = await createCalendarEvent(calendarClient, buildCalendarEventInput(context));

    console.log("Created Google Calendar event:");
    console.log(created.htmlLink ?? "(no link returned)");
  });

program.parseAsync(process.argv);
