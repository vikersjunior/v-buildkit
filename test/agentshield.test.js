'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const shield = require('../lib/agentshield');

const ROOT = path.resolve(__dirname, '..');
const CLI = path.join(ROOT, 'bin', 'vikers-buildkit.js');
const SECRET = 'sk-live-THIS-MUST-NEVER-REACH-THE-LEDGER-123456';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'buildkit-test-shield-'));
const LEDGER = path.join(tmp, '.buildkit', 'findings.md');
const REPORT = path.join(tmp, 'report.json');

test.before(() => {
  const res = spawnSync(process.execPath, [CLI, 'install', tmp, '--agent', 'claude', '--no-detect', '--skip-capabilities'], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
});
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function ingest(report, ...extra) {
  fs.writeFileSync(REPORT, typeof report === 'string' ? report : JSON.stringify(report));
  return spawnSync(process.execPath, [path.join(tmp, '.buildkit', 'bin', 'agentshield.js'), 'ingest',
    '--report', REPORT, '--feature', 'login', '--scanner-version', '1.6.0', ...extra], { encoding: 'utf8' });
}

const f = (over = {}) => ({
  id: 'perm-wildcard-0', severity: 'high', category: 'permissions', title: 'Wildcard Bash permission',
  description: 'Allows any shell command.', file: '.claude/settings.json', line: 4,
  evidence: SECRET, fix: { description: 'narrow it', before: SECRET, after: 'x', auto: false }, ...over
});

test('severity mapping: critical, high, medium recorded; low and info skipped', () => {
  const { picked, skipped } = shield.selectFindings({ findings: [
    f({ severity: 'critical' }), f({ severity: 'high' }), f({ severity: 'medium' }), f({ severity: 'low' }), f({ severity: 'info' }), f({ severity: 'weird' })
  ] });
  assert.deepEqual(picked.map(p => p.severity), ['BLOCKING', 'HIGH', 'MEDIUM']);
  assert.deepEqual(skipped, { belowMedium: 2, malformed: 1 });
});

test('no scanner free text is copied; entries name the rule, file and line only', () => {
  fs.rmSync(LEDGER, { force: true });
  const res = ingest({ findings: [
    f({ id: 'secrets-openai-0', category: 'secrets', severity: 'critical', title: `API key ${SECRET} in config`, description: `Found ${SECRET}`, file: '.mcp.json', line: 7 }),
    f({ id: 'hooks-curl-1', category: 'misc', title: 'Key abcdefghijklmnopqrst', description: 'letters-only value abcdefghijklmnopqrst' })
  ] });
  assert.equal(res.status, 0, res.stderr);
  const ledger = fs.readFileSync(LEDGER, 'utf8');
  assert.ok(!ledger.includes('sk-live-THIS'), 'raw secret reached the ledger');
  assert.ok(!ledger.includes('abcdefghijklmnopqrst'), 'free text reached the ledger');
  assert.match(ledger, /### F-001 \[BLOCKING\] open — AgentShield secrets: secrets-openai-0\n- Feature: login\n- Where: \.mcp\.json:7\n/);
  assert.match(ledger, /- Source: AgentShield 1\.6\.0, rule secrets-openai-0\n/);
  assert.equal(ledger.split(shield.TEXT_NOTE).length - 1, 2);
  assert.equal(JSON.parse(res.stdout).added.length, 2);
});

test('a rule id or category of the wrong shape is withheld', () => {
  const { picked, skipped } = shield.selectFindings({ findings: [
    f({ id: 'rule with spaces' }), f({ id: 'x-' + 'a'.repeat(30) }), f({ id: 'ok-1', category: 'bad category\n# Heading' })
  ] });
  assert.equal(skipped.malformed, 2);
  assert.equal(picked[0].title, 'AgentShield other: ok-1');
});

test('a path outside the project is withheld', () => {
  for (const file of ['/home/u/.claude/settings.json', 'C:\\Users\\u\\.claude.json', '../other/.mcp.json']) {
    const { picked } = shield.selectFindings({ findings: [f({ file })] });
    assert.match(picked[0].where, /^\[redacted path\]:4$/);
    assert.match(picked[0].pathHash, /^[0-9a-f]{12}$/);
  }
});

test('a finding already open is not added again, and lint passes', () => {
  fs.rmSync(LEDGER, { force: true });
  const report = { findings: [f()] };
  assert.equal(ingest(report).status, 0);
  const second = ingest(report);
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(JSON.parse(second.stdout), { added: [], already_open: 1, skipped_low_or_info: 0, skipped_malformed: 0 });
  assert.equal(fs.readFileSync(LEDGER, 'utf8').match(/^### F-/gm).length, 1);
  const lint = spawnSync(process.execPath, [CLI, 'lint', tmp], { encoding: 'utf8' });
  assert.ok(!/\[FAIL\].*findings/i.test(lint.stdout), lint.stdout);
});

test('bad input is refused without writing', () => {
  fs.rmSync(LEDGER, { force: true });
  assert.notEqual(ingest('not json').status, 0);
  assert.notEqual(ingest({ nope: 1 }).status, 0);
  assert.notEqual(ingest({ findings: [] }, '--scanner-version', 'latest').status, 0);
  assert.ok(!fs.existsSync(LEDGER));
});

test('skill text: --path ., no write/model/network flags, never npx, mapping and no-evidence rule', () => {
  const audit = fs.readFileSync(path.join(ROOT, '.claude', 'skills', 'audit', 'SKILL.md'), 'utf8');
  const ref = fs.readFileSync(path.join(ROOT, '.claude', 'skills', 'audit', 'references', 'agentshield.md'), 'utf8');
  const commands = [...(audit + ref).matchAll(/agentshield scan[^`\n]*/g)].map(m => m[0]);
  assert.ok(commands.length >= 2);
  for (const cmd of commands) {
    assert.match(cmd, /--path \./);
    assert.doesNotMatch(cmd, /--fix|--opus|--injection|--deep|--sandbox|--supply-chain-online|--evidence-pack/);
  }
  assert.match(audit, /Never run it through `npx`/);
  assert.match(ref, /critical → `BLOCKING`, high → `HIGH`, medium → `MEDIUM`\. Low and info are not recorded\./);
  assert.match(ref, /`title`, `description`, `evidence` and `fix` fields are never copied/);
  const tools = fs.readFileSync(path.join(ROOT, '.claude', 'skills', 'tools-check', 'SKILL.md'), 'utf8');
  assert.match(tools, /npm i -D ecc-agentshield@1\.6\.0/);
  assert.match(tools, /not application code/);
});

test('tokens does not count the AgentShield reference as always loaded', () => {
  const ref = path.join(tmp, '.buildkit', 'workflow-skills', 'audit', 'references', 'agentshield.md');
  assert.ok(fs.existsSync(ref), 'reference not installed');
  const always = () => spawnSync(process.execPath, [CLI, 'tokens', tmp], { encoding: 'utf8' }).stdout.match(/Always loaded[^\n]*/)[0];
  const before = always();
  fs.appendFileSync(ref, 'x'.repeat(40000));
  assert.equal(always(), before);
});

// A secret in a path: never written anywhere, the place is kept as far as it is safe, and a hash
// tells two such files apart. Runs the documented flow (tmp, scan output there, ingest, cleanup).
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

const pathHash = p => require('node:crypto').createHash('sha256').update(p).digest('hex').slice(0, 12);

for (const [label, file, where] of [
  ['file name', `.claude/hooks/${SECRET}.sh`, '.claude/hooks/[redacted file name]:9'],
  ['folder name', `.claude/${SECRET}/settings.json`, '[redacted path]:9']
]) {
  test(`a secret in the ${label} is redacted from the ledger, ingest output and saved scanner output`, () => {
    fs.rmSync(LEDGER, { force: true });
    const xcli = path.join(tmp, '.buildkit', 'bin', 'crosscheck.js');
    const made = spawnSync(process.execPath, [xcli, 'tmp'], { cwd: tmp, encoding: 'utf8' });
    assert.equal(made.status, 0, made.stderr);
    const runDir = JSON.parse(made.stdout).dir;
    const report = path.join(runDir, 'agentshield.json');
    fs.writeFileSync(report, JSON.stringify({ findings: [f({ id: 'secrets-openai-0', category: 'secrets', severity: 'critical', file, line: 9 })] }));
    const res = spawnSync(process.execPath, [path.join(tmp, '.buildkit', 'bin', 'agentshield.js'), 'ingest',
      '--report', report, '--feature', 'login', '--scanner-version', '1.6.0'], { encoding: 'utf8' });
    assert.equal(res.status, 0, res.stderr);
    const clean = spawnSync(process.execPath, [xcli, 'cleanup', '--tmp', runDir], { cwd: tmp, encoding: 'utf8' });
    assert.equal(clean.status, 0, clean.stderr);
    assert.ok(!fs.existsSync(runDir), 'raw scanner output left behind in the temp folder');

    assert.ok(!(res.stdout + res.stderr).includes('sk-live-THIS'), 'secret in ingest output');
    fs.rmSync(REPORT, { force: true });
    for (const p of walk(tmp)) assert.ok(!fs.readFileSync(p, 'latin1').includes('sk-live-THIS'), `secret saved in ${p}`);

    const ledger = fs.readFileSync(LEDGER, 'utf8');
    assert.match(ledger, /### F-001 \[BLOCKING\] open — AgentShield secrets: secrets-openai-0\n/, 'severity changed');
    assert.ok(ledger.includes(`- Where: ${where}\n- Path hash: ${pathHash(file)}\n`), ledger);
    assert.match(ledger, /Secret in path/);
    const lint = spawnSync(process.execPath, [CLI, 'lint', tmp], { encoding: 'utf8' });
    // The only ledger FAIL is the open BLOCKING finding itself; no secret-shape warning either.
    const ledgerIssues = lint.stdout.split('\n').filter(l => l.includes('findings.md'));
    assert.deepEqual(ledgerIssues.map(l => l.trim()), ['[FAIL] .buildkit/findings.md:3: F-001 [BLOCKING] is open'], lint.stdout);
  });
}

test('path hash is stable and tells apart two secret-named files in one folder', () => {
  const other = `.claude/hooks/${SECRET.replace('123456', '654321')}.sh`;
  const a = shield.selectFindings({ findings: [f({ file: `.claude/hooks/${SECRET}.sh` })] }).picked[0];
  const again = shield.selectFindings({ findings: [f({ file: `.claude/hooks/${SECRET}.sh` })] }).picked[0];
  const b = shield.selectFindings({ findings: [f({ file: other })] }).picked[0];
  assert.equal(a.pathHash, again.pathHash);
  assert.equal(a.where, b.where);
  assert.notEqual(a.pathHash, b.pathHash);
  assert.equal(a.severity, 'HIGH');
  assert.equal(shield.alreadyRecorded(shield.formatEntry({ id: 'F-001', finding: a, feature: 'x', version: '1.6.0', date: '2026-12-09' }), b), false);
  const plain = shield.selectFindings({ findings: [f()] }).picked[0];
  assert.equal(plain.where, '.claude/settings.json:4');
  assert.equal(plain.pathHash, undefined);
});
