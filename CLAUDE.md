# CLAUDE.md

## Working with Cowork
This repo is run by two Claude sessions:

- **Cowork Claude** is the PM, lead engineer and creative director. It writes plans, makes calls with Vikers, writes task briefs and reviews results.
- **Claude Code (you)** implements: branches, code, tests, critic runs and PRs.

**At the start of every session, read `docs/handoff/BOARD.md`.** It is the source of truth for:

- current priorities
- decisions, and whether each one is approved yet
- your task queue

Protocol:
1. Take tasks only from the **Queue** whose status is `ready`. Never start one marked `blocked` or `pending-approval`.
2. Before working on a task, set its status to `in-progress`. When you finish, set it to `done` and add a line under **Log**: date, task ID, what changed, branch/PR, and anything Cowork must decide.
3. If something in a brief is wrong or unclear, don't guess. Add it under **Questions for Cowork** and move on to the next ready task.
4. Don't change the **Decisions** section. Cowork and Vikers own it.
5. If a peer session named `claude-fb` (Cowork) shows up in ListAgents, you can also message it directly. BOARD.md still holds the record.
6. At the end of each session, commit any board or plan edits on `docs/crosscheck-plan` (`docs: update handoff board`), so nothing is left uncommitted between sessions.
