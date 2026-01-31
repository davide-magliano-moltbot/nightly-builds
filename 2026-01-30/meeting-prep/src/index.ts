#!/usr/bin/env node

import { Command } from 'commander';
import * as fs from 'fs';
import chalk from 'chalk';
import { getEvents, formatEventTime } from './calendar';
import { getEmailContext } from './gmail';
import { getNotesContext } from './notes';
import { generateBriefing, formatBriefingMarkdown, formatBriefingJson } from './briefing';
import { CalendarEvent, CLIOptions } from './types';

const program = new Command();

program
  .name('meeting-prep')
  .description('Generate intelligent meeting briefings from Calendar, Gmail, and local notes')
  .version('1.0.0')
  .argument('<query>', 'Date (today, tomorrow, 2026-01-30), time (2026-01-30 08:30), or event name')
  .option('-o, --output <file>', 'Output briefing to file')
  .option('-j, --json', 'Output in JSON format')
  .option('-a, --account <type>', 'Google account to use (primary or secondary)', 'primary')
  .option('-v, --verbose', 'Show verbose output')
  .action(async (query: string, options: CLIOptions & { account: string }) => {
    try {
      const account = options.account === 'secondary' ? 'secondary' : 'primary';

      if (options.verbose) {
        console.log(chalk.gray(`Searching for events matching: "${query}"...`));
      }

      // Get calendar events
      const events = await getEvents(query, account);

      if (events.length === 0) {
        console.log(chalk.yellow('No events found matching your query.'));
        console.log(chalk.gray('Try:'));
        console.log(chalk.gray('  meeting-prep today'));
        console.log(chalk.gray('  meeting-prep tomorrow'));
        console.log(chalk.gray('  meeting-prep 2026-01-30'));
        console.log(chalk.gray('  meeting-prep "event name"'));
        process.exit(0);
      }

      // If multiple events, let user know and process all
      if (events.length > 1) {
        console.log(chalk.blue(`Found ${events.length} events:`));
        events.forEach((e, i) => {
          console.log(chalk.gray(`  ${i + 1}. ${e.title} - ${formatEventTime(e)}`));
        });
        console.log();
      }

      // Generate briefings for all events
      const briefings: string[] = [];

      for (const event of events) {
        if (options.verbose) {
          console.log(chalk.gray(`Processing: ${event.title}...`));
        }

        // Get email context
        if (options.verbose) {
          console.log(chalk.gray('  Fetching related emails...'));
        }
        const emails = await getEmailContext(
          event.attendees,
          event.title,
          event.description,
          account
        );
        if (options.verbose) {
          console.log(chalk.gray(`  Found ${emails.length} related email threads`));
        }

        // Get project notes
        if (options.verbose) {
          console.log(chalk.gray('  Searching project notes...'));
        }
        const notes = await getNotesContext(
          event.title,
          event.description,
          event.attendees
        );
        if (options.verbose) {
          console.log(chalk.gray(`  Found ${notes.length} relevant notes`));
        }

        // Generate briefing
        const briefing = generateBriefing(event, emails, notes);

        if (options.json) {
          briefings.push(formatBriefingJson(briefing));
        } else {
          briefings.push(formatBriefingMarkdown(briefing));
        }
      }

      // Combine all briefings
      let output: string;
      if (options.json) {
        output = events.length === 1
          ? briefings[0]
          : `[\n${briefings.join(',\n')}\n]`;
      } else {
        output = briefings.join('\n\n---\n\n');
      }

      // Output result
      if (options.output) {
        fs.writeFileSync(options.output, output);
        console.log(chalk.green(`✓ Briefing saved to ${options.output}`));
      } else {
        console.log(output);
      }
    } catch (error) {
      if (error instanceof Error) {
        console.error(chalk.red('Error:'), error.message);
        if (options.verbose) {
          console.error(chalk.gray(error.stack));
        }
      } else {
        console.error(chalk.red('An unexpected error occurred'));
      }
      process.exit(1);
    }
  });

// Add subcommand for listing upcoming events
program
  .command('list')
  .description('List upcoming events')
  .option('-d, --days <number>', 'Number of days to look ahead', '7')
  .option('-a, --account <type>', 'Google account to use (primary or secondary)', 'primary')
  .action(async (options: { days: string; account: string }) => {
    try {
      const account = options.account === 'secondary' ? 'secondary' : 'primary';
      const days = parseInt(options.days, 10);

      console.log(chalk.blue(`Upcoming events (next ${days} days):\n`));

      // Get events for each day
      const today = new Date();
      for (let i = 0; i < days; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() + i);
        const dateStr = date.toISOString().split('T')[0];

        const events = await getEvents(dateStr, account);

        if (events.length > 0) {
          console.log(chalk.yellow(`${dateStr}:`));
          for (const event of events) {
            const time = event.start.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            });
            console.log(`  ${time} - ${event.title}`);
          }
          console.log();
        }
      }
    } catch (error) {
      if (error instanceof Error) {
        console.error(chalk.red('Error:'), error.message);
      }
      process.exit(1);
    }
  });

program.parse();
