'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Note: spec asks for child_process.execSync. Using execFileSync (same module,
// same sync semantics) instead because it bypasses cmd.exe and preserves
// special chars (newlines, quotes) in args cross-platform. Required for test 7.

const JOT = path.resolve(__dirname, '..', 'bin', 'jot.js');

function mkTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'jot-test-'));
}

function jOk(cwd, args) {
  const out = execFileSync(process.execPath, [JOT, ...args], {
    cwd,
    encoding: 'utf8'
  });
  return out.trim();
}

function jFail(cwd, args) {
  try {
    execFileSync(process.execPath, [JOT, ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return { ok: true, stdout: '', status: 0 };
  } catch (e) {
    return {
      ok: false,
      stdout: (e.stdout || '').toString().trim(),
      stderr: (e.stderr || '').toString().trim(),
      status: e.status
    };
  }
}

function cleanup(t, dir) {
  t.after(() => {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });
}

test('1. auto-init on status', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);
  const out = jOk(dir, ['status']);
  assert.match(out, /initialized: true/);
  assert.ok(fs.existsSync(path.join(dir, '.tasks.json')), '.tasks.json must be auto-created');
});

test('2. init + status', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);
  const initOut = jOk(dir, ['init']);
  assert.equal(initOut, 'initialized');
  const statOut = jOk(dir, ['status']);
  assert.match(statOut, /initialized: true/);
  assert.match(statOut, /tasks: 0/);
});

test('3. add + ls', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);
  jOk(dir, ['add', 'task 1']);
  jOk(dir, ['add', 'task 2']);
  const out = jOk(dir, ['ls', 'todo']);
  assert.match(out, /1 \| task 1/);
  assert.match(out, /2 \| task 2/);
});

test('4. move + ls default', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);
  jOk(dir, ['add', 'task 1']);
  jOk(dir, ['move', '1', 'in_progress']);
  const out = jOk(dir, ['ls']);
  assert.match(out, /1 \| task 1/);
});

test('5. next', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);
  jOk(dir, ['add', 'task 1']);
  jOk(dir, ['add', 'task 2']);
  const out = jOk(dir, ['next']);
  assert.equal(out, '1 | task 1');
});

test('6. desc + show', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);
  jOk(dir, ['add', 'task 1']);
  jOk(dir, ['desc', '1', 'hello']);
  const out = jOk(dir, ['show', '1']);
  assert.match(out, /hello/);
});

test('7. todo set + done', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);
  jOk(dir, ['add', 'task 1']);
  jOk(dir, ['todo', '1', 'set', 'a\nb']);
  jOk(dir, ['todo', '1', 'done', '1']);
  const out = jOk(dir, ['show', '1']);
  assert.match(out, /\[x\] 1\. a/);
});

test('8. tags + filtering', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);
  jOk(dir, ['add', 'task 1']);
  jOk(dir, ['tag', '1', 'add', 'high']);
  const out = jOk(dir, ['ls', 'todo', 'high']);
  assert.match(out, /1 \| task 1/);
});

test('9. error handling', (t) => {
  const dir = mkTempDir();
  cleanup(t, dir);

  const r1 = jFail(dir, ['show', '999']);
  assert.equal(r1.ok, false);
  assert.match(r1.stdout, /^ERROR:/);
  assert.match(r1.stdout, /task 999 not found/);

  jOk(dir, ['add', 'task 1']);
  const r2 = jFail(dir, ['todo', '1', 'done', '99']);
  assert.equal(r2.ok, false);
  assert.match(r2.stdout, /^ERROR:/);
  assert.match(r2.stdout, /todo 99 not found in task 1/);
});
