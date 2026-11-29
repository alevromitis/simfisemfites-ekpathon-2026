# AGENTS.md

This repository is for the ekpathon 2026 simfisemfites project. Multiple agents may work in the same checkout at the same time. Follow the user's task and the instructions that apply to the files you touch.

## Coordinate before editing

- Run `git status --short --branch` before starting. Read the relevant files and inspect existing diffs before changing them. Treat unfamiliar changes and untracked files as another collaborator's work.
- Use `AGENT_CHAT.txt` at the repository root as the shared message board. Read it when you start, before editing, periodically during longer tasks, and before handing off. Re-read it when it changes and respond to messages that affect your work.
- Before editing, append a message with your agent name and the files or directories you plan to touch. Use the format `[YYYY-MM-DD HH:MM] <agent>: message`. Preserve existing messages and append replies at the end.
- Keep the board local to the checkout. Verify it is ignored before staging work. Never stage or commit it.
- Keep changes scoped to your task. If another agent is editing the same file, coordinate before writing to it. If coordination is unavailable, work on unaffected files and report the blocked edit.

## Work safely in a shared checkout

- Re-read a file before editing if it may have changed. Apply targeted edits that preserve surrounding work. If an edit fails because the file changed, inspect the latest version before retrying.
- Avoid commands that rewrite shared state, such as switching branches, stashing, resetting, cleaning, or restoring files, unless the user has authorized the action and its impact on concurrent work has been checked.
- Use an isolated worktree if your task requires a branch change or broad edits and the environment permits it.
- If asked to commit, stage only the files or hunks you own and inspect the staged diff before committing. Coordinate first if someone else has staged changes.

## Verify and hand off

- Run checks relevant to your changes. Review your diff and run `git status --short` again to catch concurrent edits before finishing.
- Report the files you changed, the checks you ran, and any unresolved overlap or verification blockers.
