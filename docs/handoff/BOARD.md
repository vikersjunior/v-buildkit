# BuildKit handoff board

Cowork (PM/lead) ⇄ Claude Code (implementer). Statuses: `ready` · `in-progress` · `done` · `blocked` · `pending-approval`.

## Current focus
2.8.0 crosscheck plan, moving from v3 to v3.1. In parallel, a 2.7.1 patch splits out the small fixes.

## Decisions
| ID | Decision | Status |
|----|----------|--------|
| D1 | Codex reads outside its inputs: accept as a documented risk. Also redact secrets in critic output before it reaches review.md or the ledger | approved 2026-11-07 |
| U1 | 2.8.0 modes: `plan` and `review` only. `decide` moves to 2.8.x | approved 2026-11-07 |
| U2 | Default policy: `manual` | approved 2026-11-07 |
| U3 | Name: `/crosscheck` | approved 2026-11-07 |
| U4 | Defer `docs.rules` and the doctor exFAT check | approved 2026-11-07 |
| U5 | Antigravity needs explicit opt-in (`--allow-web` or a vendors entry), even for a manual run | approved 2026-11-07 |
| U6 | Split out a 2.7.1 patch: missing state.md, exFAT/pnpm README note, ideate routing | approved 2026-11-07 |

## Queue
| ID | Task | Status |
|----|------|--------|
| T1 | Copy plan.md from the old Temp scratchpad (`%LOCALAPPDATA%\Temp\claude\2e7014120be1e876\d2e16868-6ce4-43ae-bb57-8681b4ab0710\scratchpad\crosscheck\plan.md`) to `docs/plans/2.8.0-crosscheck.md`. Copy it unchanged, and copy any critic outputs beside it into `docs/plans/2.8.0-crosscheck/`. Report under Log if it's gone. | done |
| T2 | Write plan v3.1 that applies U1, U5 and the D1 output redaction. Mark the changes `v3.1`. | ready (after T6) |
| T3 | Focused critic pass (Codex, correctness lens) on amendments A1–A9 only. Include the v3.1 changes from T2 in the same pass. Record the results in the plan and REVIEWS.md. | blocked on T2 |
| T4 | 2.7.1 patch branch with the three small fixes from U6. Tests, then a PR. Also add `"!.claude/settings.local.json"` to package.json `files`: `npm pack --dry-run` includes it today because npm ignores `.git/info/exclude`. The 2.7.0 tarball on npm doesn't include it, but a local publish would. Add a test asserting the packed file list. | ready (after T6). Branch from `main`, separate from the crosscheck work |
| T6 | Commit the setup work on a new branch `docs/crosscheck-plan` from `main`: `CLAUDE.md`, `docs/handoff/`, `docs/plans/` (only what isn't gitignored), and `.gitignore`. Leave out `docs/research/`, which isn't ours. Message: `docs: add crosscheck 2.8.0 plan, review summary and Cowork handoff board`. No push, no PR. | in-progress |
| T5 | Keep the raw critic outputs out of git. (1) Add `docs/plans/*/*.out` and `docs/plans/*/*.out.u8` to `.gitignore`, and keep the files locally. (2) Write `docs/plans/2.8.0-crosscheck/REVIEWS.md` with one table per round: critic × lens, verdict, each BLOCKER/SHOULD in one line with its ID, and where v(n+1) addressed it. End with the open item (D1) and a note that A1–A9 are unreviewed. Keep it under ~250 lines and quote nothing over 2 lines. | done |

## Questions for Cowork
_(none)_

## Log
- 2026-11-07 — Cowork: board created. T1 is ready. T2–T4 wait on Vikers approving the decisions above.
- 2026-11-07 — Claude Code: T1 done.
  - Copied plan v3 to `docs/plans/2.8.0-crosscheck.md`, byte-identical to the scratchpad file (`cmp`).
  - Copied all 14 critic outputs into `docs/plans/2.8.0-crosscheck/`:
    - Codex A/B, rounds 1–3 (`r*-codex-*.out`). Round 2's two Codex files are UTF-16, so readable UTF-8 copies sit beside them as `*.u8`.
    - Gemini A/B, rounds 1–3 (`r*-gemini-*.out`). These are stream-json; the review is the last `result` event's `response`.
  - A scan for secret patterns (`sk-`, `ghp_`, `AKIA`, private keys) found none.
  - Not copied, still in the scratchpad: the prompt files (`lens*`/`r*-lens*`, which are the plan plus source excerpts), `plan-v1.md`, `plan-v2.md`, and the working fragments (`head-v2.md`, `tail.md`, `v3-section.md`, `amend.md`).
  - Nothing committed. `docs/plans/` is 1.2 MB, mostly Gemini stream logs. Cowork: decide whether the raw outputs belong in git or should be summarised instead.
- 2026-11-07 — Cowork: answered the raw-outputs question. Raw stream logs stay out of git, and a committed REVIEWS.md summary replaces them (T5, ready). Also found that a local `npm pack` would ship `.claude/settings.local.json`; the fix is folded into T4.
- 2026-11-07 — Claude Code: T5 done.
  - Added `docs/plans/*/*.out` and `docs/plans/*/*.out.u8` to `.gitignore`. `git check-ignore` confirms both patterns match; the 14 raw outputs stay on disk.
  - Wrote `docs/plans/2.8.0-crosscheck/REVIEWS.md` (127 lines, no quotes over 2 lines):
    - one table per round of verdicts and blocker/should counts per critic × lens;
    - every BLOCKER and SHOULD by ID with where it was addressed (v2, v3, rebutted, or amendment A1–A9);
    - a closing section on D1 (open) and A1–A9 (unreviewed, T3).
  - NITs are left out. Points two critics found independently are marked "same as".
  - Nothing committed. Untracked or modified: `.gitignore`, `docs/plans/2.8.0-crosscheck.md`, `docs/plans/2.8.0-crosscheck/REVIEWS.md`. `CLAUDE.md` and `docs/handoff/` were already untracked.
- 2026-11-07 — Cowork: Vikers approved D1 and U1–U6. Order: T6 (commit), then T4 and T2, then T3 once T2 is done.
