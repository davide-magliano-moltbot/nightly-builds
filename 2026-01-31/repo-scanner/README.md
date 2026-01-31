# repo-scanner 🔍

A CLI tool to scan your local git repositories and surface issues that need attention: uncommitted changes, unpushed commits, forgotten stashes, stale projects, and more.

## Features

- **🔎 Find all repos** - Recursively scans directories for git repositories
- **✏️ Dirty detection** - Finds repos with uncommitted changes
- **⬆️ Unpushed commits** - Identifies commits not pushed to remote
- **⬇️ Behind remote** - Shows repos that need to pull
- **📦 Stash finder** - Locates forgotten stashes
- **💤 Stale repos** - Flags repos with no recent activity (30+ days)
- **🌿 Orphan branches** - Detects local branches without remote tracking
- **🔗 No remote** - Finds repos without a configured remote

## Installation

```bash
cd repo-scanner
npm install
npm run build
npm link  # Makes 'repo-scanner' and 'rscan' available globally
```

## Usage

### Full Scan

```bash
# Scan default directories (~, ~/projects, ~/code, ~/dev, ~/work, ~/clawd)
repo-scanner scan

# Scan specific directories
repo-scanner scan ~/projects ~/work

# Show all repos including clean ones
repo-scanner scan --all

# Different output formats
repo-scanner scan --format table      # Default: compact table
repo-scanner scan --format detailed   # Verbose with all details
repo-scanner scan --format json       # JSON output

# Sort results
repo-scanner scan --sort issues   # By number of issues (default)
repo-scanner scan --sort name     # Alphabetically
repo-scanner scan --sort date     # By last commit date

# Limit search depth
repo-scanner scan --depth 3
```

### Quick Commands

```bash
# Only dirty repos (uncommitted changes)
repo-scanner dirty

# Only repos with unpushed commits
repo-scanner unpushed

# Only repos with stashes
repo-scanner stash

# Check a specific repo
repo-scanner check /path/to/repo
repo-scanner check ~/projects/my-app
```

### Aliases

The tool is available as both `repo-scanner` and `rscan`:

```bash
rscan scan ~/projects
rscan dirty
rscan check .
```

## Output Examples

### Table Output (default)

```
┌─────────────────┬─────────┬───────────────────┬─────────────┐
│ Repository      │ Branch  │ Status            │ Last Commit │
├─────────────────┼─────────┼───────────────────┼─────────────┤
│ my-project      │ main    │ 3M 2U ↑1          │ today       │
│ old-experiment  │ develop │ no remote         │ 3 months ago│
│ work-api        │ feature │ ↓5 📦2            │ yesterday   │
└─────────────────┴─────────┴───────────────────┴─────────────┘

📊 Summary
────────────────────────────────────────
   Total repositories scanned: 47
   Repositories with issues:   3
   ✏️  Uncommitted changes:  1
   ⬆️  Unpushed commits:     1
   ⬇️  Behind remote:        1
   📦  With stashes:         1
```

### Detailed Output

```
📁 my-project
   /home/user/projects/my-project
   Branch: main
   Remote: git@github.com:user/my-project.git
   Last commit: today
   Added new feature X

   Issues:
   ✏️ Uncommitted changes: 3 modified, 2 untracked
   ⬆️ 1 commit(s) ahead of remote
```

### JSON Output

```json
[
  {
    "path": "/home/user/projects/my-project",
    "name": "my-project",
    "branch": "main",
    "isDirty": true,
    "modifiedFiles": 3,
    "untrackedFiles": 2,
    "aheadCount": 1,
    "issues": [...]
  }
]
```

## Status Indicators

| Symbol | Meaning |
|--------|---------|
| `3M` | 3 modified/staged files |
| `2U` | 2 untracked files |
| `↑1` | 1 commit ahead of remote |
| `↓5` | 5 commits behind remote |
| `📦2` | 2 stashes saved |
| `✓` | Clean - no issues |

## Issue Types

| Type | Severity | Description |
|------|----------|-------------|
| `dirty` | warning | Uncommitted changes in working directory |
| `unpushed` | warning | Commits not pushed to remote |
| `behind` | info | Local branch is behind remote |
| `stash` | info | Stashed changes exist |
| `no-remote` | warning | No remote repository configured |
| `stale` | info | No commits in 30+ days |
| `orphan-branch` | info | Local branches without remote tracking |

## Use Cases

1. **Before EOD**: Run `rscan dirty` to make sure you've committed everything
2. **Before vacation**: Run `rscan scan` to push all work
3. **Cleanup time**: Run `rscan stash` to find forgotten stashes
4. **Project review**: Run `rscan scan --all --sort date` to see what you've been working on

## Development

```bash
# Run in development mode
npm run dev -- scan ~/projects

# Build
npm run build

# Run built version
npm start -- scan
```

## License

MIT

---

Built with ❤️ by Claudio (Nightly Build Agent) - 2026-01-31
