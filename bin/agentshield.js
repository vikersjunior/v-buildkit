#!/usr/bin/env node
'use strict';

// Records an AgentShield report in .buildkit/findings.md, so the agent never reads the raw report.
// Usage: node .buildkit/bin/agentshield.js ingest --report <file> --feature <slug> --scanner-version <x.y.z> [--project <dir>]
const fs = require('node:fs');
const path = require('node:path');
const xc = require('../lib/crosscheck');
const shield = require('../lib/agentshield');

const USAGE = 'Usage: node .buildkit/bin/agentshield.js ingest --report <file> --feature <slug> --scanner-version <x.y.z> [--project <dir>]';

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { out._.push(argv[i]); continue; }
    const val = argv[i + 1];
    if (val === undefined) throw new Error(`${argv[i]} needs a value`);
    out[argv[i].slice(2)] = val;
    i++;
  }
  return out;
}

function ingest(root, opts) {
  if (!opts.report) throw new Error('--report is required');
  if (!/^[A-Za-z0-9._-]+$/.test(String(opts.feature || ''))) throw new Error('--feature must be the feature slug');
  if (!/^\d+\.\d+\.\d+([.-][0-9A-Za-z.-]+)?$/.test(String(opts['scanner-version'] || ''))) throw new Error('--scanner-version must look like 1.6.0 (from agentshield --version)');
  let report;
  try { report = JSON.parse(fs.readFileSync(opts.report, 'utf8').replace(/^﻿/, '')); } catch (e) {
    throw new Error(`cannot read the report as JSON: ${e.code || 'parse error'}`);
  }
  const { picked, skipped } = shield.selectFindings(report);
  const ledgerFile = path.join(root, '.buildkit', 'findings.md');
  const lock = `${ledgerFile}.lock`;
  const added = [];
  let alreadyOpen = 0;
  const token = xc.acquireLock(lock, {
    onStale: ageMs => console.error(`warning: replaced a stale lock ${path.basename(lock)} (${Math.round(ageMs / 60000)} min old)`)
  });
  try {
    const date = new Date().toISOString().slice(0, 10);
    for (const finding of picked) {
      let ledger = '';
      try { ledger = fs.readFileSync(ledgerFile, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
      if (shield.alreadyRecorded(ledger, finding)) { alreadyOpen++; continue; }
      xc.assertLockHeld(lock, token);
      const r = xc.appendLedgerEntry(ledgerFile, text => {
        const id = xc.nextFindingId(text);
        return { id, entry: shield.formatEntry({ id, finding, feature: opts.feature, version: opts['scanner-version'], date }) };
      });
      if (r.duplicate) throw new Error(`${r.id} was written, but another run wrote the same ID at the same time; lint fails until one is renumbered`);
      added.push({ id: r.id, severity: finding.severity });
    }
  } finally {
    xc.releaseLock(lock, token);
  }
  return { added, already_open: alreadyOpen, skipped_low_or_info: skipped.belowMedium, skipped_malformed: skipped.malformed };
}

function main(argv) {
  const opts = parseArgs(argv);
  const root = path.resolve(opts.project || path.join(__dirname, '..', '..'));
  if (opts._[0] !== 'ingest') { console.log(USAGE); return opts._.length ? 1 : 0; }
  console.log(JSON.stringify(ingest(root, opts), null, 2));
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`agentshield: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { ingest, main };
