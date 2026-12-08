'use strict';

// Turns an AgentShield JSON report (ecc-agentshield `scan --format json`) into findings-ledger
// entries. The report is untrusted data and its free text (title, description, evidence, fix) can
// hold secret values (fix.before is unmasked), which no pattern can reliably catch. So no free text
// is copied: an entry is built only from severity, category, rule id, file and line, each checked
// against a strict shape.
const { cleanText } = require('./crosscheck');

// critical -> BLOCKING, high -> HIGH, medium -> MEDIUM; low and info are not recorded.
const SEVERITY = Object.freeze({ critical: 'BLOCKING', high: 'HIGH', medium: 'MEDIUM' });

const TEXT_NOTE = 'Scanner text not copied (it can hold secret values); run `agentshield scan --path .` to read it.';

function safePath(file) {
  return typeof file === 'string' && file.length > 0 && file.length <= 200 &&
    !/[\u0000-\u001f\u007f\\]/.test(file) && !file.startsWith('/') && !/^[A-Za-z]:/.test(file) &&
    file.split('/').every(seg => seg !== '..');
}

// Rule ids and categories are AgentShield's own names (for example `secrets-openai-api-key-0`):
// short words joined by separators. Anything else is withheld.
function safeName(value, max) {
  const s = String(value ?? '');
  return s.length <= max && /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(s) && s.split(/[._:-]/).every(w => w.length <= 24) ? s : null;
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
    const ruleId = safeName(f.id, 80);
    if (!ruleId) { skipped.malformed++; continue; }
    const category = safeName(f.category, 40) || 'other';
    const file = String(f.file || '').replace(/\\/g, '/');
    const line = Number.isInteger(f.line) && f.line > 0 ? f.line : null;
    const where = safePath(file) ? (line ? `${file}:${line}` : file) : '(path withheld: not project-relative)';
    picked.push({ severity, ruleId, title: `AgentShield ${category}: ${ruleId}`, where, detail: TEXT_NOTE });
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

module.exports = { SEVERITY, TEXT_NOTE, selectFindings, formatEntry, alreadyRecorded };
