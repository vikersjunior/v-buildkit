# 2.8.0 crosscheck plan — critic reviews

These reviews cover the plan in `../2.8.0-crosscheck.md` (v1 → v3, 2026-11-07).

- **Critics:** Codex CLI (`gpt-6-luna`, `codex exec -s read-only`) and Gemini (`gemini-3.8-flash-high` via `agy`, stdin launcher, no tools). Each reviewed with two separate lenses:
  - **A, correctness:** is it right? The verdict is SOUND or NEEDS-CHANGES.
  - **B, authorization/operations:** would you let it run unattended? The verdict is AUTHORIZE or DO-NOT-AUTHORIZE.
- **Raw outputs:** `r<round>-<critic>-<lens>.out` in this folder, local only and git-ignored.
- **Point IDs:** CA/CB = Codex lens A/B, GA/GB = Gemini lens A/B. Each points ledger was finalised after that round's revision.
- **"Addressed in" key:**
  - `v2` / `v3`: fixed in that plan version.
  - `rebutted`: argued against with evidence.
  - `A1`–`A9`: unreviewed amendments made after the round cap.
  - `—`: still open or accepted as a risk.

## Round 1 (plan v1)

| Critic × lens | Verdict | Blockers | Shoulds |
|---|---|---|---|
| Codex A | NEEDS-CHANGES | 2 | 5 |
| Codex B | DO-NOT-AUTHORIZE | 2 | 4 |
| Gemini A | NEEDS-CHANGES | 3 | 4 |
| Gemini B | DO-NOT-AUTHORIZE | 4 | 5 |

| ID | Sev | Point | Addressed in |
|---|---|---|---|
| CA-P1 | BLOCKER | `agy` is not a key in BuildKit's agent registry (`antigravity` is) | v2: critics keyed by CLI command |
| CA-P2 | BLOCKER | No mapping from critic grades to ledger severities | v2: BLOCKER→BLOCKING, SHOULD→MEDIUM/HIGH, NIT dropped |
| CA-P3 | SHOULD | "Different vendor" and "read-only" are asserted, not shown | v2: threat model; vendor table |
| CA-P4 | SHOULD | Receipt can be stale; diff staleness left to the agent | v2: review-check.js rebuilds and hashes the patch |
| CA-P5 | SHOULD | Diff can omit untracked work | v2: temporary index includes untracked files |
| CA-P6 | SHOULD | Tests miss end-to-end gate behaviour | v2: git-fixture tests for review-check |
| CA-P7 | SHOULD | Integration points (install, packaging) unverified | v2: crosscheck added to WORKFLOW_SKILLS |
| CB-P1 | BLOCKER | Unverified gemini/claude CLI recipes could run | v2: only codex and agy supported |
| CB-P2 | BLOCKER | Receipt can pass without proving a review of the current diff | v2: review-check hashes; authenticity rebutted by threat model |
| CB-P3 | SHOULD | No per-run consent for data sent to vendors | v2: preview; explicit `vendors` for gate runs |
| CB-P4 | SHOULD | Redaction isn't guaranteed | v2: stated as best-effort in README |
| CB-P5 | SHOULD | No safe receipt replacement or cleanup | v2 (then v3: atomic swap) |
| CB-P6 | SHOULD | Releasing skill text can't be cleanly rolled back | rebutted: gates default manual; rc on `next` |
| GA-P1 | BLOCKER | agy deny list doesn't cover write tools | v2: empty temp workspace; v3: probes, MCP denied |
| GA-P2 | BLOCKER | agy not found by capability detection | v2: presence checked at run time |
| GA-P3 | BLOCKER | crosscheck missing from WORKFLOW_SKILLS | v2 |
| GA-P4 | SHOULD | spec hash breaks across CRLF/LF | v2: CRLF folded before hashing |
| GA-P5 | SHOULD | GATES test list not updated | v2 |
| GA-P6 | SHOULD | `docs.rules` misses SPEC_FILES and skill text | v2: deferred (U4) |
| GA-P7 | SHOULD | exFAT doctor check left untested | v2: dropped to a README note |
| GB-P1 | BLOCKER | Lint L7 would break users' CI on in-progress branches | v2: gate moved to review-check.js, run only by /complete |
| GB-P2 | BLOCKER | agy read-only assumed, not enforced | v2/v3: temp workspace, probes; web search disclosed |
| GB-P3 | BLOCKER | Unverified, unsandboxed gemini/claude recipes | v2 |
| GB-P4 | BLOCKER | `/crosscheck plan [file]` path traversal; redaction only on diffs | v2: containment + hygiene on every input |
| GB-P5 | SHOULD | crosscheck not in the install list | v2 |
| GB-P6 | SHOULD | Free-text critic output could inject ledger headers | v2: JSON schema, host writes gate fields |
| GB-P7 | SHOULD | No timeouts on critic processes | v2: 12 min agy, 15 min Codex |
| GB-P8 | SHOULD | Inline JSON settings break under PowerShell | v2: settings file path |
| GB-P9 | SHOULD | No interactive consent before sending code | v2: preview before each run |

## Round 2 (plan v2)

| Critic × lens | Verdict | Blockers | Shoulds |
|---|---|---|---|
| Codex A | NEEDS-CHANGES | 1 new (+ CA-P4/P5 still open) | 1 |
| Codex B | DO-NOT-AUTHORIZE | 1 new | 2 new (+ CB-P3/P5/P6 still open) |
| Gemini A | NEEDS-CHANGES | 3 | 2 |
| Gemini B | DO-NOT-AUTHORIZE | 4 | 3 |

Each critic's earlier points not listed here were marked RESOLVED by that critic.

| ID | Sev | Point | Addressed in |
|---|---|---|---|
| CA-P4/P5 | open | Receipts are consistent, not authentic | rebutted: drift threat model; README states the limit |
| CA r2-P1 | BLOCKER | `plan: blocking` + `review: manual` is never checked at /complete | v3: plan-review.md verified by review-check |
| CA r2-P2 | SHOULD | No tests for plan × review policy interaction | v3 (named in A9) |
| CB-P3 (r2) | SHOULD | Preview shows files, not content | v3: redaction count + `--show` |
| CB-P5 (r2) | SHOULD | Deleting the old receipt first loses it on interruption | v3: atomic swap |
| CB-P6 (r2) | SHOULD | Installed skill text persists after a revert | rebutted (standing) |
| CB-P8 | BLOCKER | agy web/MCP tools reachable from untrusted input | v3: gates Codex-only; agy manual-only; MCP denied (verified) |
| CB-P9 | SHOULD | Raw outputs and patch persisted in the repo | v3: no input.patch stored |
| CB-P10 | SHOULD | Gate runs lack fresh per-run consent | rebutted: committed `vendors` list; gates Codex-only |
| GA-P10 | BLOCKER | Receipt files change the rebuilt patch, so the check always fails | v3: `.buildkit/**` excluded (narrowed in A3) |
| GA-P11 | BLOCKER | review-check.js not vendored into projects | v3: added to VENDORED map |
| GA-P12 | BLOCKER | Temporary index contradicts "git diff only" | v3: temp-index procedure; real index asserted unchanged |
| GA-P13 | SHOULD | Gates chaining into an explicit-only skill | v3: gates read reference files, never invoke the skill |
| GA-P14 | SHOULD | Base ref undefined or symbolic | v3: merge-base SHA (replaced by A1) |
| GB-P11 | BLOCKER | Same as GA-P10 (found independently) | v3 |
| GB-P12 | BLOCKER | Same as GA-P11 (found independently) | v3 |
| GB-P13 | BLOCKER | Same as GA-P12 (found independently) | v3 |
| GB-P14 | BLOCKER | agy turn dies on a denied tool call | rebutted: all Gemini reviews of this plan ran through that launcher |
| GB-P15 | SHOULD | MCP reachable from agy | v3: `mcp` denied (verified) |
| GB-P16 | SHOULD | Pre-emptive receipt deletion | v3: atomic swap |
| GB-P17 | SHOULD | Ambiguous `review/` path could land at repo root | v3: full paths under the feature |

## Round 3 (plan v3) — round cap

| Critic × lens | Verdict | Blockers | Shoulds |
|---|---|---|---|
| Codex A | NEEDS-CHANGES | 0 | 3 |
| Codex B | DO-NOT-AUTHORIZE | 1 | 3 |
| Gemini A | NEEDS-CHANGES | 2 | 3 |
| Gemini B | AUTHORIZE | 0 | 4 |

| ID | Sev | Point | Addressed in |
|---|---|---|---|
| CA r3-P6 | SHOULD | Excluding all of `.buildkit/**` hides acceptance and config changes | A3 (unreviewed) |
| CA r3-P7 | SHOULD | Policy-matrix tests not listed | A9 (unreviewed) |
| CA r3-P8 | SHOULD | No tests for atomic swap, real index, binary exclusion | A9 (unreviewed) |
| CB r3-P11 | BLOCKER | Codex read-only blocks writes, not reads: an injected critic could read other files | — open, decision D1 |
| CB r3-P12 | SHOULD | Interrupted runs leave `review.tmp-*` folders | A7 (unreviewed) |
| CB r3-P13 | SHOULD | Leg JSON free text can carry project data into git | A7 (unreviewed) |
| CB r3-P14 | SHOULD | Release and CI credentials not shown as constrained | rebutted: no unattended publish in this plan |
| GA-P17 | BLOCKER | With a Codex host, gates have no eligible critic | A8 (unreviewed) |
| GA-P18 | BLOCKER | On the default branch, base = HEAD gives an empty diff | A1 (unreviewed) |
| GA-P19 | SHOULD | Default-branch discovery undefined | A1 (unreviewed) |
| GA-P20 | SHOULD | Copying `.git/index` fails in linked worktrees | A2 (unreviewed) |
| GA-P21 | SHOULD | Lifecycle SKILL.md files missing from the change list | A9 (unreviewed) |
| GB-P19 | SHOULD | Same as GA-P17 (found independently) | A8 (unreviewed) |
| GB-P20 | SHOULD | Same as GA-P20 (found independently) | A2 (unreviewed) |
| GB-P21 | SHOULD | /complete runs the check only for the review policy | A4 (unreviewed) |
| GB-P22 | SHOULD | Answering open questions makes plan-review.md stale | A5 (unreviewed) |

## Where it stands

- **Open — D1 (CB r3-P11, BLOCKER disputed):** Codex's `-s read-only` sandbox restricts writes, not reads. On the authoring Windows machine every Codex run refused shell commands, so nothing could be read. That is unproven on macOS and Linux. The recommendation (pending approval) is to accept it as a documented standing risk and to redact secrets in critic output before it reaches review.md or the ledger.
- **Unreviewed — A1–A9:** the amendments made after round 3 haven't been seen by any critic: base SHA, worktree index, narrowed exclusions, the plan × review policy check, plan-review staleness, ledger sanitising, temp cleanup, the Codex-host fallback and the test list. A focused correctness pass on A1–A9 alone is queued as T3.
- **Strongest signals:** the points two critics or two lenses found independently:
  - receipt staleness (CA-P4 + CB-P2);
  - receipts breaking their own check (GA-P10 + GB-P11);
  - the Codex-host deadlock (GA-P17 + GB-P19).

## Focused pass T3 (plan v3.1: A1–A9 and the v3.1 section only)

| Critic × lens | Verdict | Blockers | Shoulds |
|---|---|---|---|
| Codex A | NEEDS-CHANGES | 1 | 5 |

Per amendment: A1, A4 and A8 OK; A2, A3, A5, A6, A7, A9 and v3.1 NEEDS-CHANGES.

| ID | Sev | Point | Addressed in |
|---|---|---|---|
| T3-P1 | SHOULD | A5 ignores acceptance.md changes that A3 hashes | v3.2: both hashes in the plan receipt |
| T3-P2 | BLOCKER | Newlines in critic `file` or `why` can still forge ledger lines | v3.2: field allow-list + host-controlled prefix |
| T3-P3 | SHOULD | A7 cleanup can delete a concurrent run's tmp folder | v3.2: owner timestamp, 2× timeout |
| T3-P4 | SHOULD | No worktree or no-index tests for A2 | v3.2: fixtures written first in T8 |
| T3-P5 | SHOULD | SR-2 still a gate risk on macOS and Linux | accepted (D1, approved) |
| T3-P6 | SHOULD | Redaction tests skip the `file` field and some output locations | v3.2: every field × location |

A1–A9 and v3.1 have had one correctness review (this pass), and its fixes are applied in v3.2. **The plan is frozen at v3.2**: there are no further plan rounds. Tests written first in T8 enforce the fixes, and the implementation PR gets the full crosscheck review.
