'use strict';

// Turns an AgentShield JSON report (ecc-agentshield `scan --format json`) into findings-ledger
// entries. The report is untrusted data and its free text (title, description, evidence, fix) can
// hold secret values (fix.before is unmasked), which no pattern can reliably catch. So no free text
// is copied: an entry is built only from severity, category, rule id, file and line, each checked
// against a strict shape.
const { cleanText, redact, isSafeFile, sha256 } = require('./crosscheck');

// critical -> BLOCKING, high -> HIGH, medium -> MEDIUM; low and info are not recorded.
const SEVERITY = Object.freeze({ critical: 'BLOCKING', high: 'HIGH', medium: 'MEDIUM' });

const TEXT_NOTE = 'Scanner text not copied (it can hold secret values); run `agentshield scan --path .` to read it.';

const PATH_NOTE = 'Secret in path: a file or folder name holds a secret value. Rename it, rotate the secret, then re-run /audit.';

// Where a finding is. A path is checked with the same allow-list and redaction crosscheck uses for a
// critic's `file`. If redaction would change it, or it is not project-relative, the real path is
// never written: only what is safe of it, and a hash so two such places stay distinct.
function placeOf(file, line) {
  const at = line ? `:${line}` : '';
  const hash = () => sha256(file).slice(0, 12);
  if (!isSafeFile(file)) return { where: `[redacted path]${at}`, pathHash: hash() };
  if (redact(file).count === 0) return { where: file + at };
  const segs = file.split('/');
  const name = segs.pop();
  // A match spanning a slash changes no single segment: treat it as a secret in the folder.
  const folderClean = segs.every(seg => redact(seg).count === 0) && redact(name).count > 0;
  if (!folderClean) return { where: `[redacted path]${at}`, pathHash: hash(), secretInPath: true };
  return { where: `${segs.length ? segs.join('/') + '/' : ''}[redacted file name]${at}`, pathHash: hash(), secretInPath: true };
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
    const { where, pathHash, secretInPath } = placeOf(file, line);
    const finding = { severity, ruleId, title: `AgentShield ${category}: ${ruleId}`, where, detail: secretInPath ? `${PATH_NOTE} ${TEXT_NOTE}` : TEXT_NOTE };
    if (pathHash) finding.pathHash = pathHash;
    picked.push(finding);
  }
  return { picked, skipped };
}

function formatEntry({ id, finding, feature, version, date }) {
  return [
    `### ${id} [${finding.severity}] open — ${finding.title}`,
    `- Feature: ${cleanText(feature, 80) || 'none'}`,
    `- Where: ${finding.where}`,
    ...(finding.pathHash ? [`- Path hash: ${finding.pathHash}`] : []),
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
    b.includes(`- Source: AgentShield `) && b.includes(`, rule ${finding.ruleId}\n`) && b.includes(`- Where: ${finding.where}\n`) &&
    (!finding.pathHash || b.includes(`- Path hash: ${finding.pathHash}\n`)));
}

module.exports = { SEVERITY, TEXT_NOTE, PATH_NOTE, selectFindings, formatEntry, alreadyRecorded };
