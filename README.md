# jot

Minimal AI-friendly CLI task manager. Zero dependencies. Deterministic plain-text output.

## Install

```
npm install -g .
```

Or run directly:

```
node bin/jot.js <command> ...
```

## Storage

All state lives in `.tasks.json` in the current working directory. The file is auto-created on **any** command if missing — `status`, `ls`, `next`, `show`, `init`, etc. all guarantee the file exists by the time they return.

## Tests

```
node --test
```

Uses the built-in Node test runner. Zero external dependencies.

## Commands

| Command | Description |
|---|---|
| `jot status` | Print store status and task count. Always reports `initialized: true` (file is auto-created). |
| `jot init` | Explicitly create `.tasks.json` if missing. Idempotent. |
| `jot add "<title>"` | Create a task. Prints `created: <id>`. |
| `jot ls [status] [tags...]` | List tasks. Default status `in_progress`. AND across tags. |
| `jot next [status] [tags...]` | First matching task by id. Default status `todo`. |
| `jot show <id>` | Full task detail. |
| `jot set <id> "<title>"` | Replace title. |
| `jot desc <id> "<text>"` | Replace description. |
| `jot move <id> <status>` | Status: `todo` \| `in_progress` \| `done`. Sets `doneAt` when moving to `done`, clears it otherwise. |
| `jot tag <id> add <tag>` | Add tag (deduped). |
| `jot tag <id> rm <tag>` | Remove tag. |
| `jot todo <id> set "<text>"` | Replace todos. Splits on newlines, trims, drops empty lines. IDs reset from 1. |
| `jot todo <id> done <todoId>` | Mark sub-todo done. |
| `jot todo <id> undo <todoId>` | Mark sub-todo undone. |

## Output contract

- All output is plain text, no colors.
- Mutations print `ok` on success.
- Errors print `ERROR: <message>` and exit 1.
- Timestamps are unix epoch milliseconds (number).
- Empty list/next prints `empty`.

## ls/next arg parsing

If the first positional matches `todo|in_progress|done`, it's the status filter; otherwise all positionals are tags and the default status applies.

```
jot ls                      # status=in_progress, no tag filter
jot ls todo                 # status=todo
jot ls todo high            # status=todo, must have tag "high"
jot ls high                 # status=in_progress, must have tag "high"
jot ls todo high urgent     # status=todo, must have BOTH "high" AND "urgent"
```

## Exit codes

- `0` — success
- `1` — any error (invalid command, missing task/todo, bad args, IO failure)
