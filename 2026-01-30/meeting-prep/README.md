# Meeting Prep Tool

A Node.js CLI that generates intelligent meeting briefings by pulling context from Google Calendar, Gmail, and local project notes.

## Features

- **Calendar Integration**: Fetches events from Google Calendar
- **Email Context**: Searches Gmail for related emails from participants and keywords
- **Local Notes**: Scans project markdown files for relevant context using fuzzy matching
- **Smart Briefings**: Generates structured briefing documents with:
  - Participant list with response status
  - Related email threads
  - Relevant project notes
  - Suggested preparation items
  - Inferred meeting objectives

## Installation

```bash
cd meeting-prep
npm install
npm run build
npm link  # Optional: make available globally as 'meeting-prep'
```

## Prerequisites

Google OAuth tokens must be set up in `~/.clawdbot/credentials/google/`:
- `oauth_client.json` - OAuth client configuration
- `token.json` - Primary account tokens (dmag98@gmail.com)
- `token_account2.json` - Secondary account tokens (davide.magliano98@gmail.com)

Required scopes:
- `https://www.googleapis.com/auth/calendar.readonly`
- `https://www.googleapis.com/auth/gmail.readonly`

## Usage

### Generate a briefing

```bash
# By date
meeting-prep today
meeting-prep tomorrow
meeting-prep 2026-01-30

# By specific time
meeting-prep "2026-01-30 08:30"

# By event name
meeting-prep "sopralluogo cantina"

# With options
meeting-prep tomorrow --output briefing.md
meeting-prep tomorrow --json
meeting-prep tomorrow --verbose
meeting-prep tomorrow --account secondary
```

### List upcoming events

```bash
meeting-prep list
meeting-prep list --days 14
meeting-prep list --account secondary
```

### CLI Options

| Option | Description |
|--------|-------------|
| `-o, --output <file>` | Save briefing to a file |
| `-j, --json` | Output in JSON format instead of Markdown |
| `-a, --account <type>` | Use 'primary' or 'secondary' Google account |
| `-v, --verbose` | Show detailed progress output |

## Output Format

### Markdown (default)

```markdown
# Meeting Briefing: [Event Title]
📅 Date/Time: ...
📍 Location: ...

## 👥 Participants
- Name (role if known)
- Response status

## 📧 Email Context
- Related email threads
- Recent messages from participants

## 📁 Project Notes
- Related project files
- Key information excerpts

## ✅ Suggested Prep
- [ ] Preparation checklist items

## 🎯 Meeting Objectives
- Inferred goals based on context
```

### JSON

```json
{
  "event": { ... },
  "emailContext": [ ... ],
  "projectNotes": [ ... ],
  "suggestedPrep": [ ... ],
  "meetingObjectives": [ ... ],
  "generatedAt": "2026-01-30T10:00:00.000Z"
}
```

## Project Structure

```
meeting-prep/
├── src/
│   ├── index.ts      # CLI entry point
│   ├── calendar.ts   # Google Calendar integration
│   ├── gmail.ts      # Gmail search
│   ├── notes.ts      # Local file scanner
│   ├── briefing.ts   # Briefing generator
│   └── types.ts      # TypeScript interfaces
├── package.json
├── tsconfig.json
└── README.md
```

## Local Notes Scanning

The tool searches for relevant notes in:
- `/home/ubuntu/clawd/projects/`
- `/home/ubuntu/clawd/memory/`

It uses fuzzy matching (Fuse.js) to find markdown files containing:
- Keywords from the event title and description
- Participant names

## Development

```bash
# Run in development mode
npm run dev -- today

# Build
npm run build

# Run built version
npm start -- today
```

## License

MIT
