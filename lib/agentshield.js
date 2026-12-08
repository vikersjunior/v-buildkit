'use strict';

// Turns an AgentShield JSON report (ecc-agentshield `scan --format json`) into findings-ledger
// entries. The report is untrusted data: only id, severity, category, title, description, file and
// line are read, every text field is cleaned like critic text, and `evidence` and `fix` are never
// read, because they can hold the raw secret (fix.before is unmasked).
const { cleanText } = require('./crosscheck');

// critical -> BLOCKING, high -> HIGH, medium -> MEDIUM; low and info are not recorded.
const SEVERITY = Object.freeze({ critical: 'BLOCKING', high: 'HIGH', medium: 'MEDIUM' });

const SECRET_NOTE = 'Secret value not copied; see the file and line.';

// Replaces anything token-like that could be a credential: a run of 16+ key characters with both
// a letter and a digit, or any run of 32+. shortcut: pattern-based, a 16-31 char letters-only
// secret passes; upgrade to an entropy check if AgentShield ever puts values in titles.
function scrub(text) {
  return String(text).replace(/[A-Za-z0-9+/=]{16,}/g, run =>
    run.length >= 32 || (/[A-Za-z]/.test(run) && /\d/.test(run)) ? '[redacted]' : run);
}

function safePath(file) {
  return typeof file === 'string' && file.length > 0 && file.length <= 200 &&
    !/[\u0000-\u001f\u007f\\]/.test(file) && !file.startsWith('/') && !/^[A-Za-z]:/.test(file) &&
    file.split('/').every(seg => seg !== '..');
}

// Returns the findings to record, each { severity, ruleId, title, where, detail }, and what was skipped.
function selectFindings(report) {
  if (!report || !Array.isArray(report.findings)) throw new Error('not an AgentShield JSON report (no findings list)');
  const picked = [];
  const skipped = { belowMedium: 0, malformed: 0 };
  for (const f of report.findings) {
    if (!f || typeof f !== 'object') { skipped.malformed++; continue; }
    const severity = SEVERITY[String(f.severity).toLowerCase()];
    if (!severity) {
      if (['low', 'info'].includes(String(f.severity).toLowerCase())) skipped.belowMedium++;
      else skipped.malformed++;
      continue;
    }
    const ruleId = scrub(cleanText(f.id, 120)).replace(/[^A-Za-z0-9._:/-]/g, '-');
    const title = scrub(cleanText(f.title, 300));
    if (!ruleId || !title) { skipped.malformed++; continue; }
    const file = String(f.file || '').replace(/\\/g, '/');
    const line = Number.isInteger(f.line) && f.line > 0 ? f.line : null;
    const where = safePath(file) ? (line ? `${file}:${line}` : file) : '(path withheld: not project-relative)';
    // category is untrusted too, so a secret-looking rule id also counts, and every text is scrubbed.
    const secret = /secret/i.test(String(f.category)) || /^secret/i.test(ruleId);
    picked.push({ severity, ruleId, title, where, detail: secret ? SECRET_NOTE : (scrub(cleanText(f.description, 300)) || '(none)') });
  }
  return { picked, skipped };
}

function formatEntry({ id, finding, feature, version, date }) {
  return [
    `### ${id} [${finding.severity}] open — ${finding.title}`,
    `- Feature: ${cleanText(feature, 80) || 'none'}`,
    `- Where: ${finding.where}`,
    `- Found: ${date} by /audit (AgentShield)`,
    `- Source: AgentShield ${version}, rule ${finding.ruleId}`,
    '- Detail:',
    `  > ${finding.detail}`,
    ''
  ].join('\n');
}

// True when the ledger already has an open or fixed entry for this rule at this place.
function alreadyRecorded(ledger, finding) {
  const blocks = String(ledger).replace(/\r\n/g, '\n').split(/^(?=### F-\d+ )/m);
  return blocks.some(b => /^### F-\d+ \[[A-Z]+\] (open|fixed) /.test(b) &&
    b.includes(`- Source: AgentShield `) && b.includes(`, rule ${finding.ruleId}\n`) && b.includes(`- Where: ${finding.where}\n`));
}

module.exports = { SEVERITY, SECRET_NOTE, selectFindings, formatEntry, alreadyRecorded };
