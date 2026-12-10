# Viker's BuildKit Changelog

## 2.8.0-rc.2 — Safer crosscheck runs and an agent config scan

Release candidate on npm `next`: `npx vikers-buildkit@next update`. The AgentShield scan runs only when `ecc-agentshield` is already installed in the project.

### Added
- `/audit` runs an agent config scan with AgentShield (`ecc-agentshield`) when it is already installed in the project. The scan is read-only: it always uses `--path .` and never `--fix` or the model flags. `.buildkit/bin/agentshield.js ingest` records critical, high and medium findings in `findings.md`, without copying any scanner text (titles, descriptions, evidence or fixes can hold secret values). A secret in a reported file or folder name is never written either: the entry names only the safe part of the path plus a path hash, and says to rename the file. `/tools-check` suggests installing AgentShield when the project has agent config folders.

### Fixed
- `add-finding` takes over a stale `findings.md` lock safely. It renames the stale lock aside, which only one run can win, and puts back a lock another run took in the meantime. Two runs that find the same stale lock no longer both write the ledger. (rc.1 known issue)
- `/crosscheck` cleans up its temp files itself. A new `tmp` command creates each run's temp folder and removes folders that crashed runs left behind. `receipt --tmp` deletes the folder once the receipt is written, and `cleanup --tmp` deletes it when a run ends without one. Both refuse any folder `tmp` did not create. (rc.1 known issue)
- `package.json` now passes `npm pkg fix`, so `npm publish` no longer warns that it auto-corrected the file (the repository URL gets the `git+` prefix).

### Known issues
- The AgentShield secret-in-path redaction was merged without a re-run of the Codex crosscheck review, because the Codex quota was spent. That review follows after 2027-01-07.
- The `agentshield` binary is trusted because it is installed. Its identity is not verified, and it is not sandboxed.
- If an audit run is interrupted, the raw AgentShield report stays in the temp folder until `cleanup --tmp` or the next `tmp` sweep (30 minutes). It can hold secret values.
- `agentshield.js ingest` appends one entry at a time. A failure part way leaves the earlier entries; they are complete, and a rerun skips them.

## 2.8.0-rc.1 — Crosscheck: review by other vendors' models

Release candidate on npm `next`: `npx vikers-buildkit@next update`. Nothing changes until you run `/crosscheck` or set a `crosscheck` policy; the defaults are `manual`. Customized copies of `feature`, `fix`, `audit` and `complete` show as `update` conflicts.

### Added
- `/crosscheck plan` and `/crosscheck review`: independent review by models from other vendors. The method is adapted from model-crosscheck (MIT).
  - **Critics:** Codex CLI, and, on opt-in, Antigravity CLI. They run read-only in an empty folder, with the input inlined, and review with two lenses (correctness, and running unattended).
  - **Your agent** verifies every finding. The vendored `.buildkit/bin/crosscheck.js` writes the receipt and the ledger entries, so every critic field is allow-listed or cleaned, and redacted, in code.
- `crosscheck` settings in `.buildkit/config.json`: `plan` and `review` each `manual` (default), `when-sensitive` or `blocking`; `vendors` (no default) names who may receive code in gate runs.
  - Gate runs use Codex only.
  - `/feature` and `/fix` record `Base:` and `Sensitive:` lines in the spec.
  - `/audit` adds confirmed critic findings to the ledger.
  - `/complete` runs `.buildkit/bin/review-check.js`. It rebuilds the reviewed diff, including untracked files, from a temporary index and refuses a missing, critic-less or stale receipt. Lint and CI are unaffected.
  - A rebutted BLOCKER needs a one-line reason, which `/complete` shows. A feature without `acceptance.md` is refused, not reviewed.

### Fixed
- `doctor` and `status` report a broken `--link` folder as BROKEN on Windows. Without symlink rights (no Developer Mode, not admin), `--link` makes junctions, and Node cannot `lstat` a junction whose target is gone, so they said the folder did not exist. `repair` already fixed it.

### Known issues
These are fixed in rc.2.
- Two `add-finding` runs that both find the same lock older than 30 minutes can each remove it. Both may then write `.buildkit/findings.md` at once, and one finding can be lost. This needs a crashed run and two concurrent runs.
- `/crosscheck` deletes its temp prompts and raw critic outputs only because the skill tells the agent to; the tool doesn't enforce it. They sit in a temp folder outside the project.

## 2.7.1 — Small fixes from real use

Run `npx vikers-buildkit update`. No skill behaviour changes except `ideate`'s description; a customized `ideate` shows as an `update` conflict.

### Fixed
- `install` creates `.buildkit/state.md`, and `update` and `repair` restore it when it's missing; an existing one is never overwritten. A project upgraded from an older install could have none until `/fix` or `/feature` wrote one.
- Local publishes can no longer ship a developer's `.claude/settings.local.json`: `package.json` `files` now excludes it. npm ignores `.git/info/exclude`, so `npm pack` would have included it; the 2.7.0 tarball on npm doesn't. A test checks every packed path.

### Changed
- `ideate` also names startup ideas and "poke holes in it", so a request to stress-test an early idea goes to `ideate` rather than `distill-skill`. Routing evals: train 30/32 → 31/32, `ideate` 4/6, holdout unchanged; `floor.json` raised.

### Documentation
- README: projects on exFAT or FAT drives, where `--link` and pnpm's linked layout can't work, and how to avoid pnpm stripping `node_modules` when agents run project commands.

## 2.7.0 — Enforceable Gates and Small Fixes

### Changed
- `/implement` and `/complete` handle a `Type: fix` spec (customized copies of either show as `update` conflicts). `/complete`'s description now says `/audit` is needed only when it was run, matching its rules; a fix that targets a BLOCKING finding still needs `/audit` to close it.
- `/audit` records findings in a ledger, `.buildkit/findings.md`, with durable IDs (`### F-001 [BLOCKING] open — title`) and statuses open/fixed/closed/accepted/invalid. On its first run it carries every BLOCKING and HIGH finding from older reports into the ledger. `/implement` marks a finding `fixed`; only `/audit` closes it. `/complete` runs `node .buildkit/bin/lint.js` and refuses on a non-zero exit, so any lint failure, including an open or unverified BLOCKING finding, blocks completion. Customized copies of these three skills show as `update` conflicts.
- Sharper skill descriptions for `spec-init` (owns starting a new project from scratch), `spec-review` (read-only consistency check; updates belong to `spec-driven-dev`), `progress` and `ideate`, so agents pick the right one more often. If you customized one of these skills, `update` reports a conflict and keeps your text; use `update --dry-run`, then `--force` to back it up and take the new wording.
- BuildKit now requires Node.js 22 or newer (`engines`), since Node 18 and 20 are past end-of-life. CI tests Node 22 and 24 on Linux, macOS and Windows.
- Releases: the publish workflow fails when the tag doesn't match the `package.json` version, skips `npm publish` when that version is already on npm, and creates the GitHub release with generated notes.

### Fixed
- `update` no longer silently overwrites BuildKit skills you customized. Install, repair and update now record SHA-256 hashes of managed files in `.buildkit/manifest.json`. Update replaces a file only if it still matches its recorded hash, stops and lists conflicts otherwise, and with `--force` backs edited files up to `.buildkit/backups/<timestamp>/` before replacing them.
- `update` now removes files that a new release dropped, but only when they are unmodified. Previously, stale files stayed installed.
- The first `update` of an install made before this release (no manifest yet) backs up any file that differs from the new release and replaces it, instead of stopping.
- Hashes ignore CRLF/LF differences in text files, so a git checkout that converts line endings doesn't mark every skill as edited.
- `update` refuses manifest paths that are absolute or contain `..` or `\`, and paths whose parent directory resolves outside the project, so a tampered `manifest.json` or a symlinked folder can't make it write or delete files elsewhere. `install`, `repair` and `update` refuse to run when `.buildkit/`, its `workflow-skills/`, `skills-library/` or `backups/` folder, or `manifest.json` is a link, and containment is re-checked right before each write. In agent skill folders, `update` only prunes inside BuildKit's own skills, never your own. Files are written via a randomly named, exclusively created temp file and a rename. Backups get a `.gitignore`, and only the newest five timestamped runs are kept.

### Added
- `/investigate`: reproduces and localizes a bug without editing files, git state, local data or anything outside the machine, reports the likely cause with redacted evidence, and hands off to `/fix`. (Not `/debug`: Claude Code ships its own `/debug`.)
- `/fix`: the small-change path. Writes a short `fix-<slug>` spec and acceptance criteria, then stops for approval; `/implement`, `/check` and `/complete` handle a `Type: fix` spec without an Implementation_plan.md task. Larger work is sent to `/feature`; if a feature is already active, `/fix` offers to fold the bug into it or to use a separate worktree. Both commands run only when typed.
- A test fails if a skill takes a name an agent reserves for its own command (`debug`, `review`, `doctor`, `status` and others).
- `lint` checks the findings ledger: an open or fixed BLOCKING finding, a malformed or duplicate header, a missing `Reason`/`Accepted by`/`Verified in` line, an audit report naming an ID the ledger lacks or rating an open finding higher, or an unreadable ledger or report fails; a line that looks like a secret warns. CI running `lint --strict` now fails while a BLOCKING finding is open.
- Install, repair and update copy the lint checker to `.buildkit/bin/lint.js` (with `.buildkit/lib/`), tracked in the manifest, so skills run the checker from their own release without npx. `doctor` reports it as missing on projects installed before this release until you run `npx vikers-buildkit update`.
- `lint` command: read-only spec-drift checks that cost no model tokens. Flags a partial spec set, leftover template placeholders, a Current Phase that isn't in the plan, unconfirmed assumptions, and a Current Feature with no folder. Exits `1` on failures for CI.
- `update --dry-run` prints the add, update, remove and conflict plan without writing anything.
- Skill routing evals (repo only, not shipped): `npm run eval:routing` ranks the model-routed skills' descriptions against plain-language prompts, and `npm test` fails if routing drops below the recorded floor.
- `/feature` critiques its draft (missing states, implicit contracts, unobservable criteria, scope creep) and records material decisions the docs don't settle under `## Open questions` instead of guessing. `/implement` stops until they are answered.
- Proportional-engineering rule 11 in the `rules.md` template: build only for a current need, prefer the smaller reversible design. It never relaxes the Security Gate. `/audit` reports proportionality findings at `MEDIUM` or lower.

### Improved
- `/feature` and `/implement` load less context. `/feature` reads `state.md`, `rules.md` and `Progress.md` in full, the plan item, and only the matching sections of `PRD.md`, `architecture.md` and `Tech_stack.md`, in at most 4 tool rounds. The spec lists the sections the implementer needs under `## Context`, and `/implement` reads that packet instead of the whole spec set.
- Every workflow skill reuses files already read in the session instead of rereading them.
- `/feature`, `/check`, `/audit` and `/complete` run only when you ask for them. Claude Code enforces this with `disable-model-invocation`; other agents get the same instruction in the skill text.
- Shorter `spec-driven-dev`, `ideate`, `tools-check` and `spec-init` descriptions (each under 400 characters), so they cost less to keep loaded and trigger less often by mistake.

### Fixed during the release candidates
Found by running 2.7.0-rc.1 and rc.2 on a real project; none of these affected 2.6.0.
- `node .buildkit/bin/lint.js` (and so `/complete`) crashed with `require is not defined in ES module scope` in projects whose `package.json` says `"type": "module"`. BuildKit now ships `.buildkit/package.json` with `{"type": "commonjs"}` next to the checker.
- The first `update` of a 2.4–2.6 install (no manifest yet) listed every skill that changed since as a "no baseline" conflict and backed it up, even when you had never edited it. `update` now recognises an untracked file that matches a published release's copy (hashes in `lib/known-hashes.json`, refreshed with `npm run known-hashes` before each release) and updates it quietly; only files you changed are conflicts.
- `lint` reports a `Progress.md` with no `## Current Phase` heading (one written before BuildKit's template) as a WARN instead of a FAIL, so it no longer blocks `/complete`. A Current Phase that names no plan phase still fails.
- `/implement` records your approval: once you approve a spec that is awaiting approval, it sets `.buildkit/state.md`'s Lifecycle Gate to `approved (by the user, <date>)` before writing code. Previously no skill changed it.
- A `/fix` is logged once. `/implement` adds its line to `Progress.md`, and `/complete` no longer adds a second one. If `Progress.md` has no Session Log section, `/implement` uses the one log or history section the file already has, or skips the line and says so; it never creates a new section.
- `/complete` writes its completion record to `.buildkit/history/<slug>/completion.md`: the date, who approved the spec, the `/check` result, the lint result, the findings touched and any drift. It then sets `state.md` to no current feature and records the last completed one.

### Upgrading
- Node.js 22 or newer is required.
- Run `npx vikers-buildkit update`. Your specs, `.buildkit/state.md`, features and history are untouched.
- The first update from 2.4–2.6 has no manifest to compare against. It updates any file that still matches a published BuildKit release and only backs up files you changed, to `.buildkit/backups/<timestamp>/`, before replacing them; re-apply your customizations from that backup. From then on, `update` stops on customized files and lists them as conflicts; run `update --dry-run` first, and `--force` to back them up and take the new version.
- The update adds the `fix` and `investigate` skills and the lint checker in `.buildkit/bin/`, `.buildkit/lib/` and `.buildkit/package.json`. Until you update, `doctor` reports the checker as missing.
- Gates are stricter: `/complete` now runs `node .buildkit/bin/lint.js` and refuses on any lint failure (spec placeholders, a Current Phase missing from the plan, an open or unverified BLOCKING finding). If your CI runs `npx vikers-buildkit lint --strict`, it now fails while a BLOCKING finding is open.
- Older audit reports stay where they are; the next `/audit` carries their BLOCKING and HIGH findings into `.buildkit/findings.md`.

## 2.6.0 — Token Economy

### Added
- `tokens` command: estimates the context tokens each workflow command loads (skill body plus the project files it reads), so growing specs are easy to spot.
- `LICENSE` (MIT, Copyright (c) 2026 Orim Studio) and `THIRD_PARTY_NOTICES.md` for the bundled external-community skills, both now shipped in the npm package.
- Missing upstream `LICENSE` for `oklch-skill/` and the Apache-2.0 `NOTICE.md` for `impeccable-skill/`.

### Improved
- `/complete` rotates `Progress.md`: finished-phase tasks collapse to one line per phase and only the latest 10 Session Log entries stay. Removed lines are appended to `.buildkit/history/progress-archive.md`, never deleted. "Decisions Made" and "Known Issues" are never rotated.
- `/spec-review` treats archived phases as complete, and `/distill-skill` reads the archive as a session log.
- `/implement` no longer points agents at `PRD.md`, which its steps never use (about 600 fewer tokens per run).
- `spec-driven-dev` loads its rarely needed sections on demand from `references/` (`other-skills.md`, `sub-projects.md`, `background.md`). The skill text drops from about 5,300 to 3,200 tokens.

### Fixed
- Test suite on Windows: `npm test` ran no tests on Node 18/20, and the `npm pack` tests could not start `npm`.

### Upgrading
- Run `npx vikers-buildkit update` to pull the new skill files. Specs, state and history are untouched; `Progress.md` is rotated the next time `/complete` runs.

## 2.5.0 — Configurable Project Documentation Root

### Added
- Configurable Project Documentation Root allowing users to specify where BuildKit-managed project documentation (`PRD.md`, `architecture.md`, `Tech_stack.md`, `Implementation_plan.md`, `rules.md`, `Progress.md`) lives.
- `--docs-dir <path>` CLI option for `install` and `update` commands.
- Interactive documentation root selection prompt during installation.
- Single canonical `.buildkit/config.json` file for project configuration (`docs.root`).
- Single canonical configuration resolver (`lib/config.js`) enforcing path security and containment.

### Improved
- Agent documentation path resolution instructions generated in `.buildkit/agent.md`.
- `status`, `doctor`, `repair`, and `update` commands now respect configured documentation roots.
- All 12 workflow skills updated with documentation root resolution rules.

### Safety
- Non-destructive handling of existing root documentation files during installation and update.
- Path containment validation preventing path traversal or external filesystem access.
- Malformed configuration detection with safe failure modes.

## 2.4.0 — Native Node CLI + package rename

- Renamed the public npm package to `vikers-buildkit`.
- Added `v-buildkit` and `viker-buildkit` executable aliases.
- Replaced the npm CLI's Bash dependency with a native Node.js installer.
- Added Windows-friendly directory junctions for `--link` installations.
- Preserved interactive agent detection and explicit `--agent` overrides.
- Preserved multi-agent installation and capability detection.
- Added `--skip-capabilities` for faster scripted installs when desired.
