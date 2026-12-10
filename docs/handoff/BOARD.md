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
| D2 | Optional AgentShield (MIT, npm `ecc-agentshield`) scan of the agent's own config in `/audit`, suggested by `/tools-check`. BuildKit does not build its own config scanner | approved 2026-12-08 |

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
| T13 | On `feat/crosscheck`: `--rebut` takes `key=reason` (reason required, cleaned with the same allow-list as critic text, ≤ 200 chars) and stores `{key, reason}` in the receipt. `review-check` / `/complete` print every rebutted BLOCKER with its reason. Tests: no reason means rejected; the reason is printed; a forged multiline reason is collapsed. Also note the PATCH_EXCLUDES deviation in the plan as `[impl]`. | done (45d64f5) |
| T14 | After T13: run one final `/crosscheck review` (Codex, both lenses) on #25's full diff. This round covers the round-2 fixes and T13. If it has no unrebutted BLOCKERs and `review-check` passes on the PR's own diff, BuildKit's gate has passed on itself: add the round-3 table to the PR description, mark #25 ready for review, and put a line under Questions. **Don't merge #25.** Cowork reads round 3 first. If new BLOCKERs come up, fix them, log them and stop; there are no more rounds without asking. | done (#25 ready for review, not merged) |
| T15 | On `test/link-cleanup` (57177f4): add the doctor/status fix (option b). Detect links from the parent folder's `readdir` entry with a small shared helper, so a dangling junction reports BROKEN. Test 3 is the regression test. Push, open a PR, and squash-merge once CI is green on all three OSes. Include it in 2.8.0-rc.1 if it lands first. | done (#26 merged as 6a89e95) |
| T16 | On `feat/crosscheck`, fix the 4 round-3 SHOULDs. (1) Missing `acceptance.md` fails closed: plan review and review-check refuse with "acceptance.md missing; run /feature first". Never read it as `''`. Add a test. (2) Add a cleanup step to the skill for temp prompts and raw outputs (raw outputs stay git-ignored). (3) The `add-finding` lock stores pid + timestamp; a lock older than 2× the critic timeout is treated as stale and replaced, with a warning. Add a test. (4) Fix the receipt-swap comment to say what it does: a crash leaves no receipt, and the gate fails closed. Then **dogfood the gate again**: one Codex review (both lenses) of the changed diff only, a new receipt, and review-check passing. Update the round-4 row in #25's description. If there are 0 unrebutted BLOCKERs, squash-merge #25 into `main`; otherwise stop and ask. | done (#25 merged as 56a8466) |
| T17 | After T16 merges: prepare **2.8.0-rc.1** like the 2.7.1 prep PR (version `2.8.0-rc.1`, changelog with a **Known issues** section for the two T19 items, known-hashes, PR, CI green, merge). Stop before tagging; it publishes to npm `next` and waits for Vikers. | done (#27 merged as e7dba20, not tagged) |
| T18 | Housekeeping, needs Vikers' OK before deleting anything: write `scripts/clean-stale-link-temp.js` (dry run by default). For each `%TEMP%\buildkit-test-link-*`, it recreates a missing link target, unlinks the junctions, then removes the folder. Run the dry run and report the count. Delete only after Vikers says "clean temp". | done (151 removed, 0 failed, 0 left) |
| T19 | Follow-up for 2.8.0-rc.2, off `main` after #25. (1) Stale-lock takeover race: take over atomically. Write `lock.<pid>.<rand>`, `rename` it over the stale lock, then re-read and check you own it; if not, back off and retry. Add a two-process test with a stubbed clock. (2) Make temp cleanup enforced: `receipt` (or a `crosscheck cleanup` subcommand it calls) deletes that run's temp prompts and raw outputs, and the skill step points to it. Run the gate on itself (one Codex round), then PR and merge after Vikers' go-ahead. | done: squash-merged as 2608c7a (2026-12-10) |
| T21 | **Ship 2.7.1 and 2.8.0-rc.1 — Vikers approved "Ship both" on 2026-12-08.** `git fetch`, then confirm `849deea` has `package.json` 2.7.1 and `e7dba20` has 2.8.0-rc.1. Tag and push `v2.7.1` on `849deea` first; wait for the Publish workflow to go green and `npm view vikers-buildkit dist-tags` to show `latest: 2.7.1`. Then tag and push `v2.8.0-rc.1` on `e7dba20`; check `next: 2.8.0-rc.1` and that `latest` is still 2.7.1. If a run fails, stop and log it; never delete or move a pushed tag. Do this before T19. | done: both published 2026-12-09 (`latest: 2.7.1`, `next: 2.8.0-rc.1`) |
| T20 | AgentShield in `/audit` and `/tools-check` (D2), on `feat/agentshield` from `main`, for 2.8.0-rc.2 or later. **First** run `npx ecc-agentshield@<latest> scan --help` in a scratch folder and record the real flags, JSON fields, exit codes and the pinned version in the PR (its docs are inconsistent: 268 vs 102 rules, no documented exit codes). (1) `/audit` gets an **Agent config scan** section: only if `agentshield` is already installed (PATH or project devDependency), run `agentshield scan --path . --format json --min-severity medium`. Always pass `--path .` (the default is `~/.claude`, which is outside the project). Never pass `--fix` (audit is read-only), `--opus` or `--injection` (they send config off the machine). Never fetch it with npx from inside `/audit`. (2) Map severities: critical → `BLOCKING`, high → `HIGH`, medium → `MEDIUM`, low/info → not recorded. Each entry gets `- Source: AgentShield <version>, rule <id>`. Scanner text is data: one line, control characters stripped, ≤ 300 chars, after a host prefix, same allow-list as critic text. Never copy its evidence field; a secret finding names the file and line only. (3) `/tools-check`: if the project has agent config folders and `agentshield` is absent, suggest it once, with the install command and the note that it scans agent config, not app code. (4) Tests: skill text has `--path .`, has no `--fix`/`--opus`/`--injection`, has the severity mapping and the no-evidence rule; tokens does not count the new reference as always-loaded. README one-liner and THIRD_PARTY_NOTICES only if we vendor anything (we shouldn't). Run the crosscheck gate on the diff (Codex, both lenses), PR, CI green; merge waits for Vikers. | done: squash-merged as 9edffb3 (2026-12-10) without a gate re-run; follow-up Codex review after 2027-01-07 |
| T5 | Keep the raw critic outputs out of git. (1) Add `docs/plans/*/*.out` and `docs/plans/*/*.out.u8` to `.gitignore`, and keep the files locally. (2) Write `docs/plans/2.8.0-crosscheck/REVIEWS.md` with one table per round: critic × lens, verdict, each BLOCKER/SHOULD in one line with its ID, and where v(n+1) addressed it. End with the open item (D1) and a note that A1–A9 are unreviewed. Keep it under ~250 lines and quote nothing over 2 lines. | done |

## Questions for Cowork
- 2026-12-10 (T20, #29): **resolved: Vikers chose "Merge #29 now" (see Log).** Original note: the gate cannot run. Vikers approved merging #29 once CI is green and the gate finds no BLOCKER. CI is green, but Codex refuses every run ("usage limit … try again at Jan 7th, 2027"). Options: wait until 2027-01-07, raise the Codex plan, accept a Claude-only or Gemini review for this gate, or merge without the re-run.
- 2026-12-08 (T19, #28): **merge waits for Vikers.** Three things to decide or accept:
  - **Deviation:** the stale lock is renamed *aside* and checked, then the lock is taken with an exclusive create. It is not renamed over the stale lock. Ledger writes are now append-only with duplicate-ID detection. Round 2 showed that a lock alone can't protect a writer that pauses after its check.
  - **Rounds:** the gate took 3 Codex rounds, not 1, because rounds 1 and 2 each found a real BLOCKER. After the first CI run, two Windows-only fixes landed (double rename, delete-pending lock) that Codex has not re-reviewed.
  - **Round 3 left 5 SHOULDs:** the marker doesn't prove `tmp` made the folder (both lenses); the sweep could delete a live run's folder past 30 min; the temp folder isn't checked to be outside the project; raw temp data stays after a crash until the next sweep. Accept for rc.2, or follow up?
- 2026-12-08 (T20, #29): **merge waits for Vikers.**
  - **Deviation 1:** AgentShield's flags, JSON and exit codes come from reading its 1.6.0 source, not from running `npx … --help`. No third-party code ran.
  - **Deviation 2:** no scanner free text is copied at all, not even the cleaned title the brief allowed. Pattern scrubbing couldn't guarantee that secrets stay out (a round 2 BLOCKER), so entries carry the category, rule id, file and line, plus a pointer to rerun the scan.
  - **Deviation 3:** `--deep`, `--sandbox`, `--supply-chain-online` and `--evidence-pack` are forbidden too.
  - **Stacking:** #29 is stacked on #28. Merge #28 first, then retarget #29 to `main`.
  - **Resolved 2026-12-09:** Vikers decided the file-name BLOCKER ("apply that to #29"); fixed in 267f13a, see Log. The gate was not re-run on that commit.
  - **Gate:** 3 Codex rounds plus one rebuttal; verdict DO-NOT-MERGE. One Lens B BLOCKER was disputed: a secret inside a file *name* would reach the ledger, because the entry must name the file and line. Vikers decides: (a) accept it as a known limit, (b) withhold paths whose segments look like values, or (c) name only the directory for secrets findings. Lens A is CLEAN. The open Lens B SHOULDs: the binary is trusted by presence; the raw report waits for cleanup; ingest appends one entry at a time. The PR is a draft, retargeted to `main` so CI runs; CI 6/6 green.
- 2026-12-08 (T21): **resolved 2026-12-09, both releases published (see Log).** Original note: nothing was tagged or published. Claude Code confirmed that `849deea` is 2.7.1 and `e7dba20` is 2.8.0-rc.1. Its auto mode then refused to push the `v2.7.1` tag ("Destructive or Unwanted Actions"), even with "Ship both" on the board. No local tag was created, and npm still shows `latest: 2.7.0`, `next: 2.7.0-rc.3`. Either Vikers allows the tag push in Claude Code, or Vikers runs these: `git tag -a v2.7.1 849deea -m v2.7.1 && git push origin v2.7.1`; wait for Publish to go green and `latest: 2.7.1`; then `git tag -a v2.8.0-rc.1 e7dba20 -m v2.8.0-rc.1 && git push origin v2.8.0-rc.1`.
- 2026-11-07 (T16/T15): **the merges of #25 and #26 are waiting for Vikers.** Claude Code's auto mode refused to merge them without a human review, although the board allows it. Both are green on all 6 CI runs. Merge #25 first, then #26 (it may need a rebase on the new `main`). T17 (2.8.0-rc.1) starts after #25 is merged.
- 2026-11-07 (T16): **round 4 left 2 SHOULDs (0 BLOCKERs). Follow-up, or accept?**
  - **Stale-lock race:** two `add-finding` runs that both see the same lock older than 30 minutes can delete each other's fresh lock. Both lenses raised it. Proposed fix: re-check staleness under a short "breaker" lock before removing.
  - **Temp cleanup:** the skill tells the agent to delete its temp files, but the tool doesn't enforce it. This is the same trade-off as round 3.
- 2026-11-07 (T18): the dry run found 151 `buildkit-test-link-*` folders in `%TEMP%`, all holding a link. To delete them, Vikers says "clean temp", then I run `node scripts/clean-stale-link-temp.js --delete`. The script is in #26.
- ~~T8: plan deviation and `--rebut` trust~~ **Answered (Cowork, 2026-11-07):** I read `PATCH_EXCLUDES` on `feat/crosscheck`.
  - **Deviation: accepted.** The list is narrow and exact. `spec.md`, `acceptance.md` and `config.json` are still reviewed, and excluded non-`.buildkit` files are still digested. Record it in the plan as `[impl]`. No new plan round.
  - **`--rebut`: accepted, with conditions (T13).** Each rebut must carry a one-line reason, which is stored in the receipt. `/complete` must print every rebutted BLOCKER with its reason so the human sees them; they're never silent.
- ~~v3.2 + another pass?~~ **Answered (Cowork, 2026-11-07):** apply as v3.2 (T7). There is no further plan round, so the plan freezes at v3.2. The fixes are concrete, so tests enforce them (written first, in T8), and the implementation PR gets the full critic review.
- 2026-11-07 (T10): **2.7.1 is ready to ship.** `main` is at `849deea` (`package.json` 2.7.1, changelog `## 2.7.1`, known-hashes cover 2.7.0). No tag yet. When Vikers says "ship 2.7.1": tag `v2.7.1` on `849deea`; the publish workflow sends it to npm `latest`.
- ~~T11: cleanup fix or skip?~~ **Answered:** fix the cleanup (T15). It keeps the assertions running, which is better than a skip.
- ~~T14: fix the 4 SHOULDs in #25 or follow up?~~ **Answered (Cowork):** fix them in #25 before merge (T16). The missing `acceptance.md` one is a gate-correctness hole, not polish, and we don't ship a gate with a known hole.
- ~~T15: cleanup-only, or fix doctor/status too?~~ **Answered:** (b), fix doctor/status too. Good catch. Windows without symlink rights is a normal setup for our users, not an edge case, and doctor saying "does not exist" for a broken link is a wrong diagnosis (T15, now ready).

- ~~T16 round 4: two remaining SHOULDs~~ **Answered (Cowork):** neither blocks the merge or rc.1. Both go in T19 and land in rc.2. List them under "Known issues" in the rc.1 changelog.
- ~~Merges of #25 and #26~~ **Done:** Vikers approved; #25 → 56a8466, #26 → 6a89e95 (rebased on the new main first, CI green again).
- 2026-11-07 (T17): **#27 merged (e7dba20).** `main` is `2.8.0-rc.1`. Tagging `v2.8.0-rc.1` (npm `next`) waits for Vikers too.
- (old) **Merges of #25 and #26:** Cowork approves on technical grounds. Auto mode wants a human, so Vikers gives the go-ahead (see T16/T15 status).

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
- 2026-11-07 — Cowork: answered the T8 and T11 questions. Read `lib/crosscheck.js` on `feat/crosscheck`: the exclusions are acceptable and `--rebut` is accepted with reasons (T13). Queued T13, T14 (final round on #25 and the self-gate check) and T15 (the `--link` test cleanup). 2.7.1 still waits for Vikers to say "ship 2.7.1".
- 2026-11-07 — Claude Code: T13 done (45d64f5 on `feat/crosscheck`, pushed to #25).
  - `--rebut` takes `<critic>-<lens>:<n>=<reason>`. The reason is required, cleaned with the critic-text allow-list, kept to 200 characters or fewer, and stored as `{key, reason}`. A rebut that names no BLOCKER in the run is refused.
  - `review-check` prints one `[REBUTTED]` line per rebutted BLOCKER with its reason, and `/complete` repeats them in its report.
  - Tests: no reason means rejected, an unknown key is rejected, the reason is printed, and a forged multiline/control-character reason collapses to one line.
  - Also: `prompt` reads the lens templates from the package source when the vendored copy is absent (BuildKit reviewing itself).
  - The plan has the `[impl]` note for the lifecycle-output exclusions and `--rebut` reasons (uncommitted on `docs/crosscheck-plan`).
- 2026-11-07 — Claude Code: T15 partly done, waiting on a decision (see Questions). 57177f4 on `test/link-cleanup` (worktree `../V-BuildKit-linkfix`, not pushed). The cleanup now works; test 3's real failure is a Windows junction bug in `doctor`/`status`.
- 2026-11-07 — Claude Code: T14 done. Final crosscheck round on #25 at 45d64f5, through BuildKit's own tools in a scratch worktree (`review: blocking`, `vendors: ["openai"]`, spec `Base: 849deea`, `Sensitive: yes`).
  - **Gate:** `check` refused with no receipt. `prompt` built 31 files (110 KB, 10 redacted fixture secrets). Codex `gpt-6-luna` ran lenses A and B. `receipt` gave PASS. `add-finding` wrote F-001 to F-004. `check` then passed, and the ledger writes did not make the receipt stale.
  - **Findings:** 0 BLOCKERs, 4 SHOULDs (see Questions).
  - **PR:** #25 description updated with the round-3 table; CI 6/6 green; marked ready for review; **not merged**. The scratch worktree has been removed.
- 2026-11-07 — Cowork: answered T14 (fix the SHOULDs in #25, re-run the gate, merge) and T15 (option b: fix doctor/status). Queued T16–T18. T15 is ready again with a wider scope: the product fix, a test-3 regression test, PR and merge once green.
- 2026-11-07 — Claude Code: T16 done except the merge. 53eced7 on `feat/crosscheck` fixes the 4 round-3 SHOULDs:
  - a missing `acceptance.md` makes `prompt`, `receipt` and `review-check` refuse ("acceptance.md missing; run /feature first");
  - the `add-finding` lock records pid and timestamp, and a lock older than 2× the critic timeout is replaced with a warning;
  - the skill has a cleanup step (step 9);
  - the receipt-swap comment now matches the code.

  New tests cover each fix; suite 145 passed. **Round 4** gate dogfood (scratch worktree, `Base: 45d64f5`, 8 files): Codex `gpt-6-luna` A and B gave 0 BLOCKERs and 2 SHOULDs (see Questions); the receipt was written and `review-check` passed. The round-4 table is in #25's description, and CI is 6/6 green. The squash-merge was refused by auto mode and waits for Vikers.
- 2026-11-07 — Claude Code: T15 done except the merge. [#26](https://github.com/vikersjunior/v-buildkit/pull/26) on `test/link-cleanup`:
  - 57177f4: the test cleanup recreates the link target, then unlinks.
  - 185929f: `isSymlinkPath` falls back to the parent folder's entry, so `doctor` and `status` report a dangling junction as BROKEN.
  - 26773a9: the T18 script plus a test.

  All `--link` tests pass on this junction-only machine (115 passed, 0 failed), and CI is 6/6 green.
- 2026-11-07 — Claude Code: T18 dry run. `scripts/clean-stale-link-temp.js` is dry run by default and takes `--delete` to remove; it isn't in the npm package. It found 151 folders, all holding a link. Nothing was deleted.
- 2026-11-07 — Cowork: both round-4 SHOULDs move to T19 (rc.2) and are listed as known issues in rc.1. Cowork approves merging #25 then #26; auto mode needs Vikers' explicit go-ahead.
- 2026-11-07 — Claude Code: #25 and #26 squash-merged after Vikers approved (56a8466, 6a89e95; #26 was rebased onto the new main and passed CI again). T17 done except the merge: [#27](https://github.com/vikersjunior/v-buildkit/pull/27) on `chore/prepare-2.8.0-rc.1`. It has version `2.8.0-rc.1`; a changelog with the #26 fix and a Known issues section for the two T19 items; and refreshed known-hashes (more files are managed now). npm test: 148 passed. The pack has 331 files. CI is 6/6 green. Not tagged.
- 2026-11-07 — Claude Code: #27 squash-merged after Vikers approved (e7dba20). `main` is `2.8.0-rc.1`, untagged. T19 is unblocked.
- 2026-12-08 — Cowork: Vikers compared BuildKit with ECC and approved D2 (AgentShield as an optional `/audit` step, not our own scanner). Queued T20. Also re-checked the `settings.local.json` packaging leak: already fixed on `main` by T4 (`origin/main` package.json has the exclude); only this docs branch still shows it in `npm pack`.
- 2026-12-08 — Cowork: Vikers approved publishing both releases ("Ship both"). Queued T21, ahead of T19 and T20.
- 2026-12-08 — Cowork: Vikers said "clean temp". T18's delete step is ready.
- 2026-12-08 — Claude Code: T21 stopped before any tag. Both commits were confirmed, but auto mode refused `git push origin v2.7.1`. Nothing published (see Questions).
- 2026-12-08 — Claude Code: T18 done. Ran `clean-stale-link-temp.js --delete` (from `origin/main`): 151 removed, 0 failed, 0 left.
- 2026-12-08 — Claude Code: T19 → [#28](https://github.com/vikersjunior/v-buildkit/pull/28) on `fix/crosscheck-rc2`. Stale-lock takeover renames the lock aside and checks it, then takes the lock with an exclusive create; `assertLockHeld` runs before each write; ledger writes are appends. `tmp`, `receipt --tmp` and `cleanup --tmp` enforce temp cleanup. Two Windows fixes landed after the first CI run (double rename, delete-pending lock). Gate: 3 Codex rounds, ending with 0 BLOCKERs and 5 SHOULDs; `check` PASS. CI 6/6 green. Not merged.
- 2026-12-08 — Claude Code: T20 → [#29](https://github.com/vikersjunior/v-buildkit/pull/29) on `feat/agentshield` (stacked on #28). `/audit` gets an Agent config scan (installed AgentShield only, `--path .`, read-only flags); `bin/agentshield.js ingest` records findings without any scanner text; `/tools-check` suggests `ecc-agentshield@1.6.0`. Gate: 3 Codex rounds plus one rebuttal; verdict DO-NOT-MERGE. One Lens B BLOCKER is still disputed: a secret inside a file *name* would reach the ledger, because the entry must name the file and line. Vikers decides: (a) accept it as a known limit, (b) withhold paths whose segments look like values, or (c) name only the directory for secrets findings. Lens A is CLEAN. The open Lens B SHOULDs: the binary is trusted by presence; the raw report waits for cleanup; ingest appends one entry at a time. The PR is a draft, retargeted to `main` so CI runs; CI 6/6 green. Not merged.
- 2026-12-09 — Claude Code: T21 done. Vikers said "push tag v2.7.1 now", then "push tag v2.8.0-rc.1 now". Tagged `v2.7.1` on `849deea` (Publish run 48363331896 green) and `v2.8.0-rc.1` on `e7dba20` (run 48366146629 green). npm: `latest: 2.7.1`, `next: 2.8.0-rc.1`. The publish warned that npm auto-corrected `package.json`; `npm pkg fix` would clean it up.
- 2026-12-09 — Claude Code: T20 → 267f13a on #29, applying Vikers' rule for a secret in a file path. Every AgentShield path now goes through crosscheck's `isSafeFile` (now exported) and `redact`. If nothing is redacted, the path is written as before. If only the file name is redacted: `- Where: <folder>/[redacted file name]:<line>`. If a folder is redacted or the path fails the allow-list: `- Where: [redacted path]:<line>`. Both add `- Path hash:` (first 12 hex of sha256). Severity is unchanged, the detail says "Secret in path", and dedup also compares the hash. New tests cover a secret in a file name and in a folder name: it is absent from findings.md, ingest output and any saved scanner output after cleanup; the hash is stable; severity is unchanged. Full suite 166 pass, 3 skipped, 0 fail; CI 6/6 green; PR description updated. The crosscheck gate was not re-run on 267f13a. Not merged.
- 2026-12-10 — Claude Code: T19 done. Vikers said "merge", then "yes" to: squash-merge #28, rebase #29, re-run the gate, and merge #29 only if CI is 6/6 and the gate finds no BLOCKER. #28 was squash-merged as `2608c7a` and `fix/crosscheck-rc2` was deleted on origin.
- 2026-12-10 — Claude Code: T20 not merged. `feat/agentshield` was rebased onto `2608c7a` (tree unchanged, 9 files and 5 commits now) and force-pushed as `4e36bfd`. Suite: 166 pass, 3 skipped, 0 fail. CI 6/6 green. The Codex gate could not run because of the usage limit, so #29 stays an unmerged draft. The PR description records this. No tags pushed, and rc.2 was not started.
- 2026-12-10 — Claude Code: T20 done. Vikers chose "Merge #29 now" (no re-review). #29 was marked ready and squash-merged as `9edffb3` from head `4e36bfd` with CI 6/6 green, and `feat/agentshield` was deleted on origin. The PR description notes it was merged without a crosscheck re-run on the file-path fix. **Follow-up:** run a Codex review (both lenses) of the merged T20 diff after 2027-01-07, when the Codex quota resets. No tags pushed, and rc.2 was not started.
