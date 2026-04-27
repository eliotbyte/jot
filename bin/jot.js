#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const FILE = path.join(process.cwd(), '.tasks.json');
const TMP = FILE + '.tmp';
const VALID_STATUS = ['todo', 'in_progress', 'done'];

function defaultStore() {
  return { tasks: [], meta: { nextId: 1 } };
}

function fileExists() {
  try {
    fs.accessSync(FILE, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function load() {
  if (!fileExists()) return defaultStore();
  const raw = fs.readFileSync(FILE, 'utf8');
  const data = JSON.parse(raw);
  if (!data.tasks) data.tasks = [];
  if (!data.meta) data.meta = { nextId: 1 };
  if (typeof data.meta.nextId !== 'number') data.meta.nextId = 1;
  return data;
}

function save(data) {
  fs.writeFileSync(TMP, JSON.stringify(data, null, 2));
  fs.renameSync(TMP, FILE);
}

function now() {
  return Date.now();
}

function fail(msg) {
  process.stdout.write(`ERROR: ${msg}\n`);
  process.exit(1);
}

function parseId(s, label) {
  const n = Number(s);
  if (!Number.isInteger(n) || n <= 0) fail(`invalid ${label || 'id'}`);
  return n;
}

function findTask(data, id) {
  const t = data.tasks.find(t => t.id === id);
  if (!t) fail(`task ${id} not found`);
  return t;
}

function findTodo(task, todoId) {
  const td = task.todos.find(t => t.id === todoId);
  if (!td) fail(`todo ${todoId} not found in task ${task.id}`);
  return td;
}

function parseFilter(args, defaultStatus) {
  let status = defaultStatus;
  let tags = args;
  if (args.length && VALID_STATUS.includes(args[0])) {
    status = args[0];
    tags = args.slice(1);
  }
  return { status, tags };
}

function matchesFilter(task, status, tags) {
  if (task.status !== status) return false;
  for (const tag of tags) {
    if (!task.tags.includes(tag)) return false;
  }
  return true;
}

function fmtTags(tags) {
  return tags.length ? tags.join(', ') : 'none';
}

function fmtTs(ts) {
  return ts == null ? 'none' : String(ts);
}

function out(line) {
  process.stdout.write(line + '\n');
}

function requireArg(args, idx, label) {
  if (args[idx] === undefined) fail(`missing ${label}`);
  return args[idx];
}

function cmdStatus(args) {
  const initialized = fileExists();
  out(`initialized: ${initialized}`);
  if (initialized) {
    const data = load();
    out(`tasks: ${data.tasks.length}`);
  }
}

function cmdInit(args) {
  if (!fileExists()) save(defaultStore());
  out('initialized');
}

function cmdAdd(args) {
  const title = requireArg(args, 0, 'title');
  const data = load();
  const ts = now();
  const id = data.meta.nextId;
  data.meta.nextId = id + 1;
  data.tasks.push({
    id,
    title,
    description: '',
    status: 'todo',
    tags: [],
    todos: [],
    createdAt: ts,
    updatedAt: ts,
    doneAt: null
  });
  save(data);
  out(`created: ${id}`);
}

function cmdLs(args) {
  const { status, tags } = parseFilter(args, 'in_progress');
  const data = load();
  const matched = data.tasks.filter(t => matchesFilter(t, status, tags));
  if (matched.length === 0) {
    out('empty');
    return;
  }
  let header = `list: ${status}`;
  if (tags.length) header += ` | tags: ${tags.join(', ')}`;
  out(header);
  out('');
  for (const t of matched) out(`${t.id} | ${t.title}`);
}

function cmdNext(args) {
  const { status, tags } = parseFilter(args, 'todo');
  const data = load();
  const matched = data.tasks
    .filter(t => matchesFilter(t, status, tags))
    .sort((a, b) => a.id - b.id);
  if (matched.length === 0) {
    out('empty');
    return;
  }
  const t = matched[0];
  out(`${t.id} | ${t.title}`);
}

function cmdShow(args) {
  const id = parseId(requireArg(args, 0, 'id'));
  const data = load();
  const t = findTask(data, id);
  out(`id: ${t.id}`);
  out(`title: ${t.title}`);
  out(`status: ${t.status}`);
  out('');
  out('description:');
  out(t.description && t.description.length ? t.description : 'none');
  out('');
  out(`tags: ${fmtTags(t.tags)}`);
  out('');
  out(`created: ${fmtTs(t.createdAt)}`);
  out(`updated: ${fmtTs(t.updatedAt)}`);
  out(`done: ${fmtTs(t.doneAt)}`);
  out('');
  out('todos:');
  if (t.todos.length === 0) {
    out('none');
  } else {
    for (const td of t.todos) {
      out(`[${td.done ? 'x' : ' '}] ${td.id}. ${td.text}`);
    }
  }
}

function cmdSet(args) {
  const id = parseId(requireArg(args, 0, 'id'));
  const title = requireArg(args, 1, 'title');
  const data = load();
  const t = findTask(data, id);
  t.title = title;
  t.updatedAt = now();
  save(data);
  out('ok');
}

function cmdDesc(args) {
  const id = parseId(requireArg(args, 0, 'id'));
  const text = requireArg(args, 1, 'description');
  const data = load();
  const t = findTask(data, id);
  t.description = text;
  t.updatedAt = now();
  save(data);
  out('ok');
}

function cmdMove(args) {
  const id = parseId(requireArg(args, 0, 'id'));
  const status = requireArg(args, 1, 'status');
  if (!VALID_STATUS.includes(status)) fail(`invalid status: ${status}`);
  const data = load();
  const t = findTask(data, id);
  const ts = now();
  t.status = status;
  t.updatedAt = ts;
  if (status === 'done') {
    t.doneAt = ts;
  } else {
    t.doneAt = null;
  }
  save(data);
  out('ok');
}

function cmdTag(args) {
  const id = parseId(requireArg(args, 0, 'id'));
  const op = requireArg(args, 1, 'tag op (add|rm)');
  const tag = requireArg(args, 2, 'tag');
  const data = load();
  const t = findTask(data, id);
  if (op === 'add') {
    if (!t.tags.includes(tag)) t.tags.push(tag);
  } else if (op === 'rm') {
    t.tags = t.tags.filter(x => x !== tag);
  } else {
    fail('invalid command');
  }
  t.updatedAt = now();
  save(data);
  out('ok');
}

function cmdTodo(args) {
  const id = parseId(requireArg(args, 0, 'id'));
  const op = requireArg(args, 1, 'todo op (set|done|undo)');
  const data = load();
  const t = findTask(data, id);

  if (op === 'set') {
    const text = args[2] !== undefined ? args[2] : '';
    const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    t.todos = lines.map((line, i) => ({ id: i + 1, text: line, done: false }));
    t.updatedAt = now();
    save(data);
    out('ok');
    return;
  }

  if (op === 'done' || op === 'undo') {
    const todoId = parseId(requireArg(args, 2, 'todoId'), 'todoId');
    const td = findTodo(t, todoId);
    td.done = op === 'done';
    t.updatedAt = now();
    save(data);
    out('ok');
    return;
  }

  fail('invalid command');
}

function dispatch(argv) {
  const [, , cmd, ...rest] = argv;
  switch (cmd) {
    case 'status': return cmdStatus(rest);
    case 'init':   return cmdInit(rest);
    case 'add':    return cmdAdd(rest);
    case 'ls':     return cmdLs(rest);
    case 'next':   return cmdNext(rest);
    case 'show':   return cmdShow(rest);
    case 'set':    return cmdSet(rest);
    case 'desc':   return cmdDesc(rest);
    case 'move':   return cmdMove(rest);
    case 'tag':    return cmdTag(rest);
    case 'todo':   return cmdTodo(rest);
    default:       fail('invalid command');
  }
}

try {
  dispatch(process.argv);
} catch (e) {
  fail(e && e.message ? e.message : String(e));
}
