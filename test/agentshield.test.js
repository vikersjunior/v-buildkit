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

test('evidence and fix are never copied; a secret finding names the file and line only', () => {
  fs.rmSync(LEDGER, { force: true });
  const res = ingest({ findings: [
    f({ id: 'secrets-openai-0', category: 'secrets', severity: 'critical', title: 'API key in config', description: `Found ${SECRET}`, file: '.mcp.json', line: 7 }),
    f({ id: 'hooks-curl-1', description: 'pipes a download to sh' }) // evidence and fix.before still hold SECRET
  ] });
  assert.equal(res.status, 0, res.stderr);
  const ledger = fs.readFileSync(LEDGER, 'utf8');
  assert.ok(!ledger.includes('sk-live-THIS'), 'raw secret reached the ledger');
  assert.match(ledger, /### F-001 \[BLOCKING\] open — API key in config\n- Feature: login\n- Where: \.mcp\.json:7\n/);
  assert.match(ledger, /- Source: AgentShield 1\.6\.0, rule secrets-openai-0\n/);
  assert.ok(ledger.includes(shield.SECRET_NOTE));
  assert.equal(JSON.parse(res.stdout).added.length, 2);
});

test('secret-looking values are scrubbed whatever the category says', () => {
  const { picked } = shield.selectFindings({ findings: [
    f({ category: 'misc', title: `Key ghp_${'a1'.repeat(18)} in hook`, description: `Value AKIAIOSFODNN7EXAMPLE and ${'Z'.repeat(40)}` }),
    f({ id: 'secrets-aws-2', category: 'other', description: 'plain words only' })
  ] });
  assert.match(picked[0].title, /^Key .*\[redacted\] in hook$/i);
  assert.doesNotMatch(picked[0].title, /a1a1/);
  assert.match(picked[0].detail, /^Value \[redacted\] and \[redacted\]$/i);
  assert.equal(picked[1].detail, shield.SECRET_NOTE);
  assert.equal(picked[1].ruleId, 'secrets-aws-2');
});

test('scanner text is cleaned to one short line', () => {
  const { picked } = shield.selectFindings({ findings: [f({ title: 'Bad\nline\u001b[31m two ' + 'x'.repeat(400) })] });
  assert.ok(!/[\n\u001b]/.test(picked[0].title));
  assert.ok(picked[0].title.length <= 300);
});

test('a path outside the project is withheld', () => {
  for (const file of ['/home/u/.claude/settings.json', 'C:\\Users\\u\\.claude.json', '../other/.mcp.json']) {
    const { picked } = shield.selectFindings({ findings: [f({ file })] });
    assert.equal(picked[0].where, '(path withheld: not project-relative)');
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
  assert.match(ref, /`evidence` and `fix` fields are never copied/);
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
