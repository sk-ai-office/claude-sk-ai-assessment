import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMemoryRepository, createPostgresRepository, migrate,
  MAX_STATE_BYTES, WORKSPACE_TTL_SECONDS, AI_BUDGET_LIMIT_CENTS,
} from '../server/repository.js';

const status = expected => error => error.status === expected;

// A shared SQL transport models revision checks rather than returning canned
// responses. Two repository instances below therefore compete over the same row.
function database({ now = Date.now, rejectUpdates = false } = {}) {
  const workspaces = new Map();
  const rates = new Map();
  const budgets = new Map();
  const calls = [];
  const sql = async (parts, ...values) => {
    const statement = parts.join('?').replace(/\s+/g, ' ').trim();
    calls.push({ statement, values });
    if (statement.startsWith('CREATE ')) return [];
    if (statement.startsWith('DELETE FROM childcare_workspaces')) {
      let deleted = 0;
      for (const [id, row] of workspaces) {
        if (row.expiresAt <= now() && deleted < values[0]) { workspaces.delete(id); deleted += 1; }
      }
      return [];
    }
    if (statement.startsWith('DELETE FROM childcare_rate_limits')) {
      let deleted = 0;
      for (const [key, row] of rates) {
        if (row.bucket < Math.floor(now() / 1000) - values[0] && deleted < values[1]) {
          rates.delete(key); deleted += 1;
        }
      }
      return [];
    }
    if (statement.startsWith('INSERT INTO childcare_workspaces')) {
      const [id, serialized] = values;
      if (workspaces.has(id)) return [];
      workspaces.set(id, { state: JSON.parse(serialized), revision: 0, expiresAt: now() + WORKSPACE_TTL_SECONDS * 1000 });
      return [{ id }];
    }
    if (statement.startsWith('SELECT state')) {
      const row = workspaces.get(values[0]);
      return row?.expiresAt > now() ? [{ state: structuredClone(row.state), revision: row.revision }] : [];
    }
    if (statement.startsWith('UPDATE childcare_workspaces')) {
      const [serialized, id, revision] = values;
      const row = workspaces.get(id);
      if (rejectUpdates || !row || row.expiresAt <= now() || row.revision !== revision) return [];
      row.state = JSON.parse(serialized);
      row.revision += 1;
      return [{ revision: row.revision }];
    }
    if (statement.startsWith('WITH settings')) {
      const [key, windowSeconds] = values;
      const second = Math.floor(now() / 1000);
      const bucket = Math.floor(second / windowSeconds) * windowSeconds;
      const old = rates.get(key);
      const count = old?.bucket === bucket ? old.count + 1 : 1;
      rates.set(key, { bucket, count });
      return [{ count, retry_after: Math.max(1, bucket + windowSeconds - second) }];
    }
    if (statement.startsWith('INSERT INTO childcare_ai_budget')) {
      const [key, initial, increment, guardIncrement, limit] = values;
      const old = budgets.get(key);
      if (old !== undefined && old + guardIncrement > limit) return [];
      const reserved_cents = old === undefined ? initial : old + increment;
      budgets.set(key, reserved_cents);
      return [{ reserved_cents }];
    }
    throw new Error('Unexpected test SQL statement');
  };
  return { sql, calls, workspaces, budgets };
}

for (const kind of ['memory', 'postgres']) {
  function setup() {
    let time = Date.UTC(2026, 10, 26, 12, 0);
    const now = () => time;
    const db = database({ now });
    const repository = kind === 'memory' ? createMemoryRepository({ now }) : createPostgresRepository(db.sql);
    return { repository, db, advance: milliseconds => { time += milliseconds; } };
  }

  test(`${kind}: creation, read and mutation return detached state`, async () => {
    const { repository } = setup();
    const original = { counter: 0, nested: { message: 'Before' } };
    const created = await repository.create('workspace-a', original);
    original.nested.message = 'Changed input';
    created.nested.message = 'Changed create result';
    const read = await repository.read('workspace-a');
    assert.equal(read.nested.message, 'Before');
    read.nested.message = 'Changed read result';
    const result = await repository.mutate('workspace-a', draft => {
      draft.counter += 1;
      return draft.nested;
    });
    result.message = 'Changed mutation result';
    assert.deepEqual(await repository.read('workspace-a'), { counter: 1, nested: { message: 'Before' } });
    assert.equal(await repository.read('missing'), null);
    await assert.rejects(repository.create('workspace-a', {}), status(409));
    await assert.rejects(repository.mutate('missing', () => {}), status(404));
  });

  test(`${kind}: failed or asynchronous callbacks do not persist any edits`, async () => {
    const { repository } = setup();
    await repository.create('workspace-a', { count: 0 });
    const expected = Object.assign(new Error('Domain validation failed'), { status: 400 });
    await assert.rejects(repository.mutate('workspace-a', draft => {
      draft.count = 99;
      throw expected;
    }), error => error === expected);
    await assert.rejects(repository.mutate('workspace-a', async draft => {
      draft.count = 50;
      await Promise.resolve();
      draft.count = 60;
    }), status(400));
    await assert.rejects(repository.mutate('workspace-a', draft => {
      draft.count = 20;
      return () => {};
    }), status(400));
    assert.deepEqual(await repository.read('workspace-a'), { count: 0 });
  });

  test(`${kind}: UTF-8 state size is limited before creation and mutation`, async () => {
    const { repository } = setup();
    const oversized = { text: 'é'.repeat(MAX_STATE_BYTES / 2) };
    await assert.rejects(repository.create('too-big', oversized), status(413));
    assert.equal(await repository.read('too-big'), null);
    await repository.create('workspace-a', { text: 'Original' });
    await assert.rejects(repository.mutate('workspace-a', draft => { draft.text = oversized.text; }), status(413));
    assert.deepEqual(await repository.read('workspace-a'), { text: 'Original' });
    const circular = {};
    circular.self = circular;
    await assert.rejects(repository.create('invalid', circular), status(400));
    await assert.rejects(repository.create('invalid', []), status(400));
  });

  test(`${kind}: expiry remains seven days after creation despite reads and updates`, async () => {
    const { repository, advance } = setup();
    await repository.create('workspace-a', { count: 0 });
    advance(WORKSPACE_TTL_SECONDS * 1000 - 1);
    assert.deepEqual(await repository.read('workspace-a'), { count: 0 });
    await repository.mutate('workspace-a', draft => { draft.count += 1; });
    advance(1);
    assert.equal(await repository.read('workspace-a'), null);
    await assert.rejects(repository.mutate('workspace-a', () => {}), status(404));
    await repository.create('workspace-b', { fresh: true });
    assert.deepEqual(await repository.read('workspace-b'), { fresh: true });
    // Creating a new workspace removes the expired row, allowing ID reuse only
    // after its complete expiration. Runtime IDs are random hashes.
    await repository.create('workspace-a', { reset: true });
  });

  test(`${kind}: fixed-window request limits are atomic and isolated by key`, async () => {
    const { repository, advance } = setup();
    const outcomes = await Promise.allSettled(Array.from({ length: 4 }, () => repository.consumeRate('ip-hash', 2, 60)));
    assert.equal(outcomes.filter(result => result.status === 'fulfilled').length, 2);
    for (const outcome of outcomes.filter(result => result.status === 'rejected')) {
      assert.equal(outcome.reason.status, 429);
      assert.equal(outcome.reason.retryAfter, 60);
    }
    assert.equal((await repository.consumeRate('different-ip', 2, 60)).remaining, 1);
    advance(60_000);
    assert.deepEqual(await repository.consumeRate('ip-hash', 2, 60), { remaining: 1, retryAfter: 60 });
    await assert.rejects(repository.consumeRate('ip-hash', 0, 60), status(400));
  });

  test(`${kind}: global AI reservations stop at the lifetime cap and survive workspace cleanup`, async () => {
    const { repository, advance } = setup();
    await repository.create('visitor-before', { count: 0 });
    const outcomes = await Promise.allSettled(Array.from({ length: AI_BUDGET_LIMIT_CENTS + 20 }, () => repository.reserveAiBudget()));
    const allowed = outcomes.filter(outcome => outcome.status === 'fulfilled');
    const rejected = outcomes.filter(outcome => outcome.status === 'rejected');
    assert.equal(allowed.length, 1000);
    assert.deepEqual(allowed.at(-1).value, { reservedCents: 1000, remainingCents: 0 });
    assert.equal(rejected.length, 20);
    assert.ok(rejected.every(outcome => outcome.reason.status === 429 && outcome.reason.code === 'ai_budget_exhausted'));
    await repository.mutate('visitor-before', draft => { draft.count = 0; });
    advance((WORKSPACE_TTL_SECONDS + 1) * 1000);
    await repository.create('visitor-after', { fresh: true });
    await assert.rejects(repository.reserveAiBudget(), error => error.status === 429 && error.code === 'ai_budget_exhausted');
  });
}

test('independent hosted instances cannot both reserve the last AI budget cent', async () => {
  const db = database();
  const first = createPostgresRepository(db.sql);
  const second = createPostgresRepository(db.sql);
  for (let index = 0; index < AI_BUDGET_LIMIT_CENTS - 1; index++) await first.reserveAiBudget();
  const results = await Promise.allSettled([first.reserveAiBudget(), second.reserveAiBudget()]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.filter(result => result.status === 'rejected').length, 1);
  assert.deepEqual(results.find(result => result.status === 'fulfilled').value, { reservedCents: 1000, remainingCents: 0 });
  // A cold function instance and repeated schema setup keep the same ledger.
  await migrate(db.sql);
  await assert.rejects(createPostgresRepository(db.sql).reserveAiBudget(), error => error.code === 'ai_budget_exhausted');
  const statements = db.calls.filter(call => call.statement.startsWith('INSERT INTO childcare_ai_budget'));
  assert.ok(statements.every(call => /ON CONFLICT .* WHERE .* <= \? RETURNING reserved_cents/.test(call.statement)));
  assert.ok(statements.every(call => !call.statement.includes('openai-demo-lifetime-v1')));
});

test('independent hosted instances retry revision conflicts without losing either update', async () => {
  const db = database();
  const first = createPostgresRepository(db.sql);
  const second = createPostgresRepository(db.sql);
  await first.create('shared-workspace', { count: 0, messages: [] });
  const results = await Promise.all([
    first.mutate('shared-workspace', draft => { draft.count += 1; draft.messages.push('first'); return draft.count; }),
    second.mutate('shared-workspace', draft => { draft.count += 1; draft.messages.push('second'); return draft.count; }),
  ]);
  assert.deepEqual(results.sort(), [1, 2]);
  const stored = await first.read('shared-workspace');
  assert.equal(stored.count, 2);
  assert.deepEqual(stored.messages.sort(), ['first', 'second']);
  assert.equal(db.calls.filter(call => call.statement.startsWith('UPDATE childcare_workspaces')).length, 3);
});

test('hosted conflicts stop after five attempts and never save a rejected draft', async () => {
  const db = database({ rejectUpdates: true });
  const repository = createPostgresRepository(db.sql);
  await repository.create('workspace-a', { count: 0 });
  let evaluated = 0;
  await assert.rejects(repository.mutate('workspace-a', draft => { evaluated += 1; draft.count += 1; }), status(409));
  assert.equal(evaluated, 5);
  assert.equal((await repository.read('workspace-a')).count, 0);
});

test('SQL uses parameters for identifiers and state, and cleanup is bounded', async () => {
  const db = database();
  const repository = createPostgresRepository(db.sql);
  const id = "hash'; DROP TABLE childcare_workspaces; --";
  await repository.create(id, { text: "quotation ' ;" });
  assert.equal((await repository.read(id)).text, "quotation ' ;");
  for (const call of db.calls) assert.ok(!call.statement.includes(id));
  const cleanup = db.calls.filter(call => call.statement.startsWith('DELETE '));
  assert.equal(cleanup.length, 2);
  assert.ok(cleanup.every(call => call.values.at(-1) === 100));
});

test('migration is explicit and connection errors are sanitized', async () => {
  const db = database();
  await migrate(db.sql);
  assert.equal(db.calls.length, 5);
  assert.ok(db.calls.every(call => call.statement.startsWith('CREATE ')));
  const unavailable = async () => { throw new Error('private connection string must not escape'); };
  const repository = createPostgresRepository(unavailable);
  await assert.rejects(repository.read('workspace-a'), error => error.status === 503 && !error.message.includes('private'));
  await assert.rejects(repository.reserveAiBudget(), error => error.status === 503 && !error.message.includes('private'));
  await assert.rejects(migrate(unavailable), error => error.status === 503 && !error.message.includes('private'));
});

test('invalid budget storage responses never authorize an upstream reservation', async () => {
  for (const reserved_cents of [undefined, null, 'invalid', 0, -1, 1001, 1.5]) {
    const repository = createPostgresRepository(async () => [{ reserved_cents }]);
    await assert.rejects(repository.reserveAiBudget(), error => error.status === 503);
  }
});
