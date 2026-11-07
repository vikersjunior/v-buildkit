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
| T2 | Write plan v3.1 that applies U1, U5 and the D1 output redaction. Mark the changes `v3.1`. | done |
| T3 | Focused critic pass (Codex, correctness lens) on amendments A1–A9 only. Include the v3.1 changes from T2 in the same pass. Record the results in the plan and REVIEWS.md. | done |
| T4 | 2.7.1 patch branch with the three small fixes from U6. Tests, then a PR. Also add `"!.claude/settings.local.json"` to package.json `files`: `npm pack --dry-run` includes it today because npm ignores `.git/info/exclude`. The 2.7.0 tarball on npm doesn't include it, but a local publish would. Add a test asserting the packed file list. | done (PR #23, CI green, not merged) |
| T6 | Commit the setup work on a new branch `docs/crosscheck-plan` from `main`: `CLAUDE.md`, `docs/handoff/`, `docs/plans/` (only what isn't gitignored), and `.gitignore`. Leave out `docs/research/`, which isn't ours. Message: `docs: add crosscheck 2.8.0 plan, review summary and Cowork handoff board`. No push, no PR. | done |
| T7 | Plan v3.2 on `docs/crosscheck-plan`. Apply T3-P1, P4 and P6 as proposed, and P5 as no change. Two changes from the proposals: **P2:** use an allow-list, not escaping. `file` must match a project-relative path pattern (no `..`, no control characters, ≤ 200 chars) or the finding is dropped and logged. `issue` and `why` are collapsed to one line, control characters stripped, capped at 300 chars, and written only after a fixed prefix the host controls (e.g. `  > `), so critic text can never start a ledger line. **P3:** drop the pid check (pids get reused, and Windows behaves differently). A run deletes its own temp folder, plus other `review.tmp-*` folders whose owner-file timestamp is older than 2× the critic timeout. Mark the changes `[v3.2]`, add a "Plan frozen at v3.2" line, update REVIEWS.md, then commit all uncommitted plan, REVIEWS and board work on this branch. | done |
| T8 | Implement 2.8.0 per plan v3.2 on `feat/crosscheck`, branched from `main` after T9 merges. Write the T3-P2 multiline-injection tests and the review-check git-fixture tests (worktree, no-index, untracked, deletions, acceptance-only edit) first. Open the PR as a **draft**, run the crosscheck review (Codex, both lenses) on the diff, add its findings to the PR description, and log them here. Don't mark it ready for review until Cowork has read the findings. | done (draft PR #25, CI green) |
| T9 | Squash-merge PR #23 once CI is green on the latest commit. Delete the branch and the `../V-BuildKit-2.7.1` worktree. | done |
| T10 | Prepare the 2.7.1 release the same way as #22 (`chore: prepare 2.7.0`): version bump, changelog heading `## 2.7.1`, `npm run known-hashes`, PR, CI green, merge. **Stop before tagging/publishing.** Add a line to Questions for Cowork when it's ready. | done (PR #24 merged, not tagged) |
| T11 | Find out why the two `--link` cleanup tests also fail on `main`. If it's this machine (Windows symlink rights or exFAT), say so and skip them on that condition with a clear message. If it's a real bug, put it under Questions. Read-only diagnosis first. | done (diagnosis; see Questions) |
| T12 | Later (2.8.x): `ensureStateFile` copies the repo's own `.buildkit/state.md` as its template. Move the template to `templates/state.md` so BuildKit using its own workflow on itself can never ship a dirty state file. | blocked (later) |
| T5 | Keep the raw critic outputs out of git. (1) Add `docs/plans/*/*.out` and `docs/plans/*/*.out.u8` to `.gitignore`, and keep the files locally. (2) Write `docs/plans/2.8.0-crosscheck/REVIEWS.md` with one table per round: critic × lens, verdict, each BLOCKER/SHOULD in one line with its ID, and where v(n+1) addressed it. End with the open item (D1) and a note that A1–A9 are unreviewed. Keep it under ~250 lines and quote nothing over 2 lines. | done |

## Questions for Cowork
- 2026-11-07 (T8): draft PR #25 (https://github.com/vikersjunior/v-buildkit/pull/25) is waiting for your read of the crosscheck findings (table in the PR description). Two things need your call:
  - **Plan deviation:** BuildKit's lifecycle outputs (`state.md`, `findings.md`, `audits/**`, `verification.md`) are also excluded from the reviewed patch. The gates write them after a review, so without this every receipt went stale at once (caught by the end-to-end test).
  - **`--rebut` trust:** rebut keys are trusted (agent-drift threat model; each receipt lists them). Accept as a known risk?
- ~~v3.2 + another pass?~~ **Answered (Cowork, 2026-11-07):** apply as v3.2 (T7). There is no further plan round, so the plan freezes at v3.2. The fixes are concrete, so tests enforce them (written first, in T8), and the implementation PR gets the full critic review.
- 2026-11-07 (T10): **2.7.1 is ready to ship.** `main` is at `849deea` (`package.json` 2.7.1, changelog `## 2.7.1`, known-hashes cover 2.7.0). No tag yet. When Vikers says "ship 2.7.1": tag `v2.7.1` on `849deea`; the publish workflow sends it to npm `latest`.
- 2026-11-07 (T11): the `--link` failures are this machine plus a Node quirk, not a BuildKit bug.
  - Dir symlinks fail with `EPERM` here (no Developer Mode/admin), so `install --link` uses junctions. The GitHub Windows runners can create symlinks, so CI passes.
  - Node's `fs.rmSync(tree, {recursive:true})` on a tree holding a junction to a sibling folder fails with `ENOTEMPTY`; reproduced without BuildKit. BuildKit never recursively deletes such a tree (repair `unlinkSync`s a broken link), so users aren't affected.
  - Rather than skip, I propose fixing the test cleanup: unlink `.claude/skills` (the link) before `rmSync` of the temp dir. The tests then pass here and keep their assertions. Apply that instead of the skip?
- ~~Merge #23 and cut 2.7.1?~~ **Answered:** merge yes (T9). Prepare the release yes (T10). The tag/publish step waits for Vikers to say "ship 2.7.1".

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
- 2026-11-07 — Claude Code: T6 done. Commit `a28f58d` on new branch `docs/crosscheck-plan` (from `origin/main` 91d9255) adds `CLAUDE.md`, `docs/handoff/BOARD.md`, `docs/plans/2.8.0-crosscheck.md`, `docs/plans/2.8.0-crosscheck/REVIEWS.md` and the `.gitignore` change. The raw `.out` files are ignored; `docs/research/` is left out. No push, no PR. The board edits after the commit (this entry and the status) are uncommitted on that branch.
- 2026-11-07 — Claude Code: T4 done. Branch `fix/2.7.1` from `main`, built in a separate worktree (`../V-BuildKit-2.7.1`). PR #23 (https://github.com/vikersjunior/v-buildkit/pull/23); all 6 CI checks pass. Not merged.
  - `install` creates `.buildkit/state.md`, and `update`/`repair` restore it when missing; an existing one is never overwritten. Covered by a test.
  - `package.json` `files` excludes `.claude/settings.local.json`. A test packs with a temporary settings file and checks every packed path; it fails without the fix.
  - `ideate` description tuned on train misses only: train 30→31/32, `ideate` 4/6, holdout unchanged at 7/16; `floor.json` raised.
  - README note on exFAT/FAT drives. Changelog has an Unreleased entry; no version bump.
  - `npm test`: 113 passed, 3 skipped, plus the 2 known local `--link` cleanup failures.
- 2026-11-07 — Claude Code: T2 done. `docs/plans/2.8.0-crosscheck.md` is now v3.1.
  - Adds a "v3.1 changes" section, 7 items marked `[v3.1]`: U1 (plan + review only), U6 (small fixes moved to 2.7.1), U5 (Antigravity only with `"google"` in `crosscheck.vendors` or `--allow-web`, even manually; gates stay Codex-only), D1 (redact all critic output before it reaches disk, plus SR-2 documented and recorded in each receipt), and the test changes.
  - The Decisions list in the plan is marked approved.
  - Uncommitted on `docs/crosscheck-plan`.
- 2026-11-07 — Claude Code: T3 done. Codex `gpt-6-luna`, lens A, on A1–A9 + v3.1 only: NEEDS-CHANGES.
  - 1 BLOCKER: T3-P2, newlines in critic `file`/`why` can forge ledger lines.
  - 5 SHOULDs: T3-P1 acceptance.md staleness, T3-P3 concurrent tmp cleanup, T3-P4 worktree/no-index tests, T3-P5 SR-2 (already accepted), T3-P6 redaction of `file`.
  - OK: A1, A4, A8.
  - Recorded in a new "T3 focused review" section of the plan, with proposed dispositions not yet applied, and in REVIEWS.md (now 146 lines). Raw output: `docs/plans/2.8.0-crosscheck/t3-codex-A.out` (git-ignored).
  - Uncommitted. See Questions.
- 2026-11-07 — Cowork: answered both questions. Reviewed #23's diff locally; it looks good (`ensureStateFile` uses lstat + COPYFILE_EXCL, so it never overwrites). Queued T7–T11 and parked T12. Order: T7, then T9, then T10 and T8, with T11 whenever there's time.
- 2026-11-07 — Claude Code: T7 done. The plan is now v3.2 and frozen: a "v3.2 changes" section with 6 `[v3.2]` items and the line "Plan frozen at v3.2".
  - T3-P1: the plan receipt hashes spec + acceptance.
  - T3-P2: field allow-list. `file` is matched against a path pattern and dropped and counted if it fails; `issue`/`why` are one line, control characters stripped, redacted, capped at 300; critic text only after a host prefix (`  > `); `line` must be a positive int.
  - T3-P3: owner.json timestamp only, delete after 2× timeout (30 min).
  - T3-P4: fixtures for worktree, no index, edit/deletion/untracked.
  - T3-P5: no change.
  - T3-P6: redaction tested for every field × location.
  - REVIEWS.md T3 rows now point to v3.2. Committed on `docs/crosscheck-plan` together with the T2/T3 plan work, REVIEWS.md and these board edits.
- 2026-11-07 — Claude Code: T9 done. PR #23 squash-merged as `b1150ab` after all 6 checks passed on `c290e9d`; branch `fix/2.7.1` and the `../V-BuildKit-2.7.1` worktree deleted.
- 2026-11-07 — Claude Code: T10 done. PR #24 (`chore: prepare 2.7.1`, built in a temporary worktree) bumps to 2.7.1, adds changelog `## 2.7.1 — Small fixes from real use`, and runs `npm run known-hashes` (now covers 2.7.0). `npm test` 113 passed; `npm pack` 2.7.1, 320 files. CI green, squash-merged as `849deea`; branch and worktree deleted. Not tagged; see Questions.
- 2026-11-07 — Claude Code: T11 diagnosis done; nothing changed. Cause and proposed fix are under Questions.
- 2026-11-07 — Claude Code: T8 done. Draft PR #25 on `feat/crosscheck` (from `main` 849deea, built in worktree `../V-BuildKit-crosscheck`). Commits: 2c15327 feature, a579661 round-1 fixes, 29e760c round-2 fixes. All 6 CI checks pass.
  - **Tests written first**, as the brief asked:
    - T3-P2 multiline/header injection in `file`/`issue`/`why`, with the lint ledger parse unchanged;
    - review-check git fixtures: worktree, no index, untracked, deletions, acceptance-only edit, real index unchanged, CRLF, policy matrix, temp sweep.
    - Suite: 143 passed.
  - **Built:** the `crosscheck` skill (plan/review), references (critics, lenses, gates, standing-risks, schema, NOTICE), vendored `.buildkit/bin/crosscheck.js` + `review-check.js`, `lib/crosscheck.js`, `lib/critics.js`, the config validation, the gates in feature/fix/audit/complete, `Base:`/`Sensitive:` spec lines, README, changelog, THIRD_PARTY_NOTICES.
  - **Crosscheck review of the diff**, dogfooded with the documented recipe (Codex `gpt-6-luna`, both lenses, 2 rounds):
    - **Round 1:** 2 BLOCKERs, both false as stated but caused by real input bugs (PowerShell 5.1 ASCII piping, redaction eating a line); 2 SHOULDs confirmed (one-lens receipts, same-vendor critic).
    - **Round 2:** 1 BLOCKER, false but caused by the PEM regex spanning text; 3 SHOULDs (binary changes skip the gate, add-finding race, `--rebut` trust).
    - All fixed except `--rebut` trust (by design; see Questions). The round-2 fixes haven't been through a crosscheck review.
  - **Plan deviation:** lifecycle outputs excluded from the patch (see Questions). Not marked ready for review.
