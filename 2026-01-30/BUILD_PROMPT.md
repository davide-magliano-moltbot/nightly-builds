# Meeting Prep Tool — Build Prompt

## Overview
Build a **Meeting Prep Tool** — a Node.js CLI that generates intelligent meeting briefings by pulling context from Google Calendar, Gmail, and local project notes.

## Requirements

### Core Features
1. **Input**: Takes a meeting/event identifier (date, time, or event name)
2. **Calendar Integration**: Reads Google Calendar events via OAuth (tokens in `~/.clawdbot/credentials/google/`)
3. **Email Context**: Searches Gmail for related emails (by participants, keywords, subject)
4. **Local Notes**: Scans project markdown files for relevant context
5. **Output**: Generates a structured briefing document

### Briefing Output Structure
```markdown
# Meeting Briefing: [Event Title]
📅 Date/Time: ...
📍 Location: ...

## 👥 Participants
- Name (role if known)
- Recent communication summary

## 📧 Email Context
- Key threads related to this meeting
- Recent messages from participants
- Important points/decisions

## 📁 Project Notes
- Related project files found
- Key information extracted

## ✅ Suggested Prep
- Questions to prepare
- Documents to review
- Points to raise

## 🎯 Meeting Objectives
- Inferred goals based on context
```

### Technical Stack
- Node.js / TypeScript
- Google APIs (googleapis) for Calendar & Gmail
- Commander.js for CLI
- OAuth2 using existing tokens:
  - `~/.clawdbot/credentials/google/token.json` (dmag98@gmail.com)
  - `~/.clawdbot/credentials/google/token_account2.json` (davide.magliano98@gmail.com)
  - `~/.clawdbot/credentials/google/oauth_client.json` (client config)

### CLI Interface
```bash
# By date
meeting-prep tomorrow
meeting-prep 2026-01-30

# By time range
meeting-prep "2026-01-30 08:30"

# By event name
meeting-prep "sopralluogo cantina"

# Output options
meeting-prep tomorrow --output briefing.md
meeting-prep tomorrow --json
```

### Implementation Notes
1. Use existing Google OAuth tokens — don't require re-auth
2. Search Gmail for emails involving meeting participants (last 30 days)
3. Scan `/home/ubuntu/clawd/projects/` and `/home/ubuntu/clawd/memory/` for related notes
4. Use fuzzy matching for keywords in local files
5. Generate Markdown output by default

### Testing
After building, test with:
1. `meeting-prep 2026-01-30` — should find the "sopralluogo cantina" and "demo Clawdbot" events
2. Verify it fetches relevant emails
3. Verify it finds related project notes

### Files to Create
- `package.json` — dependencies
- `tsconfig.json` — TypeScript config
- `src/index.ts` — CLI entry point
- `src/calendar.ts` — Calendar integration
- `src/gmail.ts` — Gmail search
- `src/notes.ts` — Local file scanner
- `src/briefing.ts` — Briefing generator
- `src/types.ts` — TypeScript types
- `README.md` — Documentation

## Build it fully functional!
