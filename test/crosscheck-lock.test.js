'use strict';

// The findings.md lock (stale takeover without races) and the run's temp folder (enforced cleanup).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const xc = require('../lib/crosscheck');

const MIN = 60 * 1000;
const STALE = 2 * xc.CRITIC_TIMEOUT_MS;

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'buildkit-test-lock-'));
}

test('a fresh lock is respected and a stale one is replaced (stubbed clock)', () => {
  const dir = tmpDir();
  try {
    const lock = path.join(dir, 'findings.md.lock');
    const t0 = 1_000_000_000_000;
    fs.writeFileSync(lock, JSON.stringify({ pid: 1, created: t0, token: 'other' }));
    // Not stale yet: waits, then gives up.
    let waits = 0;
    assert.throws(() => xc.acquireLock(lock, { now: () => t0 + STALE - MIN, tries: 3, wait: () => waits++ }), /held by another run/);
    assert.equal(waits, 3);
    assert.equal(JSON.parse(fs.readFileSync(lock, 'utf8')).token, 'other');
    // Stale: replaced once, with the age reported.
    let age = null;
    const token = xc.acquireLock(lock, { now: () => t0 + STALE + MIN, onStale: a => { age = a; }, wait: () => assert.fail('no wait') });
    assert.equal(age, STALE + MIN);
    assert.equal(JSON.parse(fs.readFileSync(lock, 'utf8')).token, token);
    // Release removes only our own lock.
    xc.releaseLock(lock, 'someone-else');
    assert.ok(fs.existsSync(lock));
    xc.releaseLock(lock, token);
    assert.ok(!fs.existsSync(lock));
    assert.deepEqual(fs.readdirSync(dir), [], 'no aside files left');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a takeover whose renamed file was renamed again by another run retries (Windows double rename)', () => {
  const dir = tmpDir();
  try {
    const lock = path.join(dir, 'findings.md.lock');
    const t0 = 1_000_000_000_000;
    fs.writeFileSync(lock, JSON.stringify({ pid: 1, created: t0, token: 'crashed' }));
    let stolen = false;
    const token = xc.acquireLock(lock, {
      now: () => t0 + STALE + MIN,
      // Another run's rename of the same file lands after ours, so our aside name is gone.
      afterAside: () => {
        if (stolen) return;
        stolen = true;
        const aside = fs.readdirSync(dir).find(n => n.startsWith('findings.md.lock.'));
        fs.renameSync(path.join(dir, aside), path.join(dir, 'findings.md.lock.other'));
      }
    });
    assert.ok(stolen);
    assert.equal(JSON.parse(fs.readFileSync(lock, 'utf8')).token, token);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a takeover never removes a lock another run took after the staleness read', () => {
  const dir = tmpDir();
  try {
    const lock = path.join(dir, 'findings.md.lock');
    const t0 = 1_000_000_000_000;
    const now = () => t0 + STALE + MIN;
    fs.writeFileSync(lock, JSON.stringify({ pid: 1, created: t0, token: 'crashed' }));
    const fresh = JSON.stringify({ pid: 2, created: now(), token: 'winner' });
    let raced = false;
    let seenAtWait = null;
    const token = xc.acquireLock(lock, {
      now,
      // Between our staleness read and our rename, another run replaces the stale lock and takes it.
      beforeTakeover: () => {
        if (raced) return;
        raced = true;
        fs.rmSync(lock);
        fs.writeFileSync(lock, fresh);
      },
      // While we wait, the winner's lock must be intact; then the winner finishes.
      wait: () => {
        seenAtWait = fs.readFileSync(lock, 'utf8');
        fs.rmSync(lock);
      }
    });
    assert.equal(seenAtWait, fresh, "the winner's lock was put back, not deleted");
    assert.equal(JSON.parse(fs.readFileSync(lock, 'utf8')).token, token);
    xc.releaseLock(lock, token);
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a takeover that loses to a third run stops, and a holder whose lock moved writes nothing', () => {
  const dir = tmpDir();
  try {
    const lock = path.join(dir, 'findings.md.lock');
    const t0 = 1_000_000_000_000;
    const now = () => t0 + STALE + MIN;
    fs.writeFileSync(lock, JSON.stringify({ pid: 1, created: t0, token: 'crashed' }));
    const fresh = JSON.stringify({ pid: 2, created: now(), token: 'holder' });
    const third = JSON.stringify({ pid: 3, created: now(), token: 'third' });
    assert.throws(() => xc.acquireLock(lock, {
      now,
      // The holder takes the lock after our staleness read; a third run takes it while it is moved aside.
      beforeTakeover: () => { fs.rmSync(lock); fs.writeFileSync(lock, fresh); },
      afterAside: () => fs.writeFileSync(lock, third, { flag: 'wx' }),
      wait: () => assert.fail('must not wait')
    }), /another run took the lock during a stale-lock takeover; nothing written/);
    assert.equal(fs.readFileSync(lock, 'utf8'), third, "the third run's lock is untouched");
    // The holder's check before writing now fails, so it writes nothing.
    assert.throws(() => xc.assertLockHeld(lock, 'holder'), /no longer holds the lock .*; nothing written/);
    assert.doesNotThrow(() => xc.assertLockHeld(lock, 'third'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ledger appends never lose another run\'s finding, and a shared ID is reported', () => {
  const dir = tmpDir();
  try {
    const ledger = path.join(dir, 'findings.md');
    const entry = id => `### ${id} [HIGH] open — x\n- Where: a.js:1\n- Detail: d\n`;
    // First write creates the ledger.
    assert.deepEqual(xc.appendLedgerEntry(ledger, () => ({ id: 'F-001', entry: entry('F-001') })), { id: 'F-001', duplicate: false });
    // A late writer (it read the ledger before another run appended F-002) appends rather than replacing.
    const r = xc.appendLedgerEntry(ledger, text => {
      fs.appendFileSync(ledger, '\n' + entry('F-002')); // the other run, between our read and our write
      return { id: 'F-002', entry: entry('F-002') };
    });
    assert.equal(r.duplicate, true);
    const text = fs.readFileSync(ledger, 'utf8');
    assert.equal([...text.matchAll(/^### F-002 /gm)].length, 2, 'both findings kept');
    assert.match(text, /^# Findings\n\n### F-001 /);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('two processes facing the same stale lock never hold it at once', async () => {
  const dir = tmpDir();
  try {
    const lock = path.join(dir, 'findings.md.lock');
    const log = path.join(dir, 'log.txt');
    fs.writeFileSync(lock, JSON.stringify({ pid: 1, created: Date.now() - STALE - MIN, token: 'crashed' }));
    const child = `
      const fs = require('fs');
      const xc = require(${JSON.stringify(path.join(__dirname, '..', 'lib', 'crosscheck.js'))});
      const [lock, log, name] = process.argv.slice(1);
      for (let i = 0; i < 5; i++) {
        const token = xc.acquireLock(lock, { wait: () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5), tries: 2000 });
        fs.appendFileSync(log, 'start ' + name + '\\n');
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
        fs.appendFileSync(log, 'end ' + name + '\\n');
        xc.releaseLock(lock, token);
      }`;
    const run = name => new Promise((resolve, reject) => {
      const p = spawn(process.execPath, ['-e', child, lock, log, name], { stdio: ['ignore', 'ignore', 'pipe'] });
      let err = '';
      p.stderr.on('data', d => { err += d; });
      p.on('exit', code => (code === 0 ? resolve() : reject(new Error(`${name} exited ${code}: ${err}`))));
    });
    await Promise.all([run('a'), run('b')]);
    const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
    assert.equal(lines.length, 20);
    // Every start is immediately followed by the same run's end: no overlap.
    for (let i = 0; i < lines.length; i += 2) {
      assert.match(lines[i], /^start (a|b)$/);
      assert.equal(lines[i + 1], lines[i].replace('start', 'end'), `overlap at line ${i + 1}: ${lines.join(' | ')}`);
    }
    assert.ok(!fs.existsSync(lock));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the run temp folder: created with its parts, removed only when it is ours, swept when stale', () => {
  const made = [];
  try {
    const a = xc.makeCrosscheckTmp();
    made.push(a);
    assert.equal(path.dirname(fs.realpathSync.native(a)), fs.realpathSync.native(os.tmpdir()));
    for (const d of ['inputs', 'out', 'work']) assert.deepEqual(fs.readdirSync(path.join(a, d)), []);
    assert.ok(xc.isCrosscheckTmp(a));

    // Refused: no marker, or not directly under the OS temp folder.
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'buildkit-crosscheck-'));
    made.push(plain);
    assert.throws(() => xc.removeCrosscheckTmp(plain), /not a crosscheck temp folder/);
    const nested = path.join(a, 'buildkit-crosscheck-abcdef');
    fs.mkdirSync(nested);
    fs.writeFileSync(path.join(nested, '.buildkit-crosscheck'), '{}');
    assert.throws(() => xc.removeCrosscheckTmp(nested), /not a crosscheck temp folder/);
    assert.ok(fs.existsSync(plain) && fs.existsSync(nested));

    xc.removeCrosscheckTmp(a);
    assert.ok(!fs.existsSync(a));

    // A folder left by a crashed run is swept when the next run starts; a recent one is kept.
    const old = xc.makeCrosscheckTmp({ now: Date.now() - 3 * xc.CRITIC_TIMEOUT_MS });
    const recent = xc.makeCrosscheckTmp();
    made.push(old, recent);
    made.push(xc.makeCrosscheckTmp());
    assert.ok(!fs.existsSync(old), 'stale run folder swept');
    assert.ok(fs.existsSync(recent), 'a running folder is kept');
  } finally {
    for (const d of made) fs.rmSync(d, { recursive: true, force: true });
  }
});
