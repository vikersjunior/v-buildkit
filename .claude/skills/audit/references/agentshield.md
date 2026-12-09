# Agent config scan (AgentShield)

Read this only during `/audit`, in the "Agent config scan" step. AgentShield (`ecc-agentshield`, MIT) scans agent configuration in this project: `.claude/`, `CLAUDE.md`, `AGENTS.md`, `.mcp.json`, hooks, settings and similar files. It does not scan application code.

## When to run it

Run it only if `agentshield` is already installed: on `PATH`, or as `node_modules/.bin/agentshield` from a project devDependency. Otherwise skip the scan and say so in the report in one line. Never fetch it with `npx`, `npm exec`, `pnpm dlx` or similar from `/audit`, and never install it from here. `/tools-check` suggests installing it.

## Steps

1. `agentshield --version` (or `node_modules/.bin/agentshield --version`). Keep the version it prints, for example `1.6.0`.
2. `node .buildkit/bin/crosscheck.js tmp`. It prints `{ "dir": "<tmp>" }`.
3. Run exactly this, with no other flags:

   ```
   agentshield scan --path . --format json --min-severity medium -o <tmp>/agentshield.json
   ```

   Exit code 0 means no critical findings, and 2 means critical findings exist. Both are a completed scan. Any other exit code means the scan failed: say so in the report, run step 5, and record nothing.
4. `node .buildkit/bin/agentshield.js ingest --report <tmp>/agentshield.json --feature <feature-slug> --scanner-version <version>`. It writes the findings to `.buildkit/findings.md` and prints only counts and new IDs.
5. `node .buildkit/bin/crosscheck.js cleanup --tmp <tmp>`. Run it even if an earlier step failed.

Do not open, print or summarise the JSON report yourself. It can hold secret values. `ingest` reads it for you.

## Flags that are never used here

`--fix` rewrites files. `--opus`, `--injection` and `--deep` send project content to a model. `--sandbox` runs hooks. `--supply-chain-online` goes to the network. `--evidence-pack` writes raw evidence. `/audit` is read-only and offline, so none of these are ever passed. Always pass `--path .`: without it, AgentShield scans `~/.claude` when the project has no `.claude/` folder.

## How findings are recorded

- Severity: critical → `BLOCKING`, high → `HIGH`, medium → `MEDIUM`. Low and info are not recorded.
- Each entry gets `- Source: AgentShield <version>, rule <id>`. A finding already `open` or `fixed` with the same rule and place is not added again.
- No scanner free text is copied. The finding's `title`, `description`, `evidence` and `fix` fields are never copied, because any of them can hold a secret value. Each entry is titled `AgentShield <category>: <rule id>`, names the file and line, and says how to read the scanner's own text. A rule id or category that is not a plain short name is withheld.
- Paths go through the same allow-list and secret redaction crosscheck uses. A path that would be redacted, or is not project-relative, is never written: `- Where:` becomes `<folder>/[redacted file name]:<line>` when only the file name holds the secret, otherwise `[redacted path]:<line>`, and a `- Path hash:` line (first 12 hex characters of the path's sha256) tells such places apart. Severity is unchanged and the detail says "Secret in path": rename the file or folder and rotate the secret.
- Re-check and close these entries like any other finding (`closed` only by `/audit`, with `- Verified in:`).
