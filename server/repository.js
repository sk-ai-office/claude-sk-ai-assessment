import { neon } from '@neondatabase/serverless';

export const MAX_STATE_BYTES = 2 * 1024 * 1024;
export const WORKSPACE_TTL_SECONDS = 7 * 24 * 60 * 60;
const MAX_MUTATION_ATTEMPTS = 5;
const CLEANUP_LIMIT = 100;
export const AI_BUDGET_LIMIT_CENTS = 1_000;
export const AI_BUDGET_RESERVATION_CENTS = 1;
const AI_BUDGET_KEY = 'openai-demo-lifetime-v1';

function problem(status, message, extra = {}) {
  return Object.assign(new Error(message), { status }, extra);
}

function validateId(id) {
  if (typeof id !== 'string' || !id.length || id.length > 300) {
    throw problem(400, 'A valid workspace identifier is required.');
  }
}

function serializeState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    throw problem(400, 'Workspace state must be a JSON object.');
  }
  let serialized;
  try {
    serialized = JSON.stringify(state);
  } catch {
    throw problem(400, 'Workspace state must contain valid JSON data.');
  }
  if (typeof serialized !== 'string') throw problem(400, 'Workspace state must contain valid JSON data.');
  if (Buffer.byteLength(serialized, 'utf8') > MAX_STATE_BYTES) {
    throw problem(413, 'This demonstration workspace is full. Start a new demo to continue.');
  }
  const normalized = JSON.parse(serialized);
  if (!normalized || typeof normalized !== 'object' || Array.isArray(normalized)) {
    throw problem(400, 'Workspace state must be a JSON object.');
  }
  return serialized;
}

function parseState(state) {
  return JSON.parse(serializeState(typeof state === 'string' ? JSON.parse(state) : state));
}

function prepareMutation(state, mutate) {
  if (typeof mutate !== 'function') throw problem(400, 'A workspace update is required.');
  const draft = parseState(state);
  const result = mutate(draft);
  if (result && typeof result.then === 'function') {
    // The isolated draft is never saved, including changes made after an await.
    Promise.resolve(result).catch(() => {});
    throw problem(400, 'Workspace updates must be synchronous.');
  }
  let detachedResult;
  try {
    detachedResult = structuredClone(result);
  } catch {
    throw problem(400, 'Workspace updates must return serializable data.');
  }
  return { serialized: serializeState(draft), result: detachedResult };
}

function validateRate(key, limit, windowSeconds) {
  if (typeof key !== 'string' || !key.length || key.length > 300
    || !Number.isSafeInteger(limit) || limit < 1 || limit > 1_000_000
    || !Number.isSafeInteger(windowSeconds) || windowSeconds < 1 || windowSeconds > 86_400) {
    throw problem(400, 'Invalid request limit settings.');
  }
}

function rateResult(count, limit, retryAfter) {
  if (count > limit) {
    throw problem(429, 'Too many requests. Please wait before trying again.', { retryAfter });
  }
  return { remaining: limit - count, retryAfter };
}

function budgetResult(reservedCents) {
  if (reservedCents === undefined) {
    throw problem(429, 'The demo’s total AI budget has been reached. The source guide is still available.', { code: 'ai_budget_exhausted' });
  }
  if (!Number.isSafeInteger(reservedCents) || reservedCents < AI_BUDGET_RESERVATION_CENTS || reservedCents > AI_BUDGET_LIMIT_CENTS) {
    throw problem(503, 'The demo AI budget could not be confirmed. Please try again.');
  }
  return { reservedCents, remainingCents: AI_BUDGET_LIMIT_CENTS - reservedCents };
}

function connection(providedSql) {
  let sql = providedSql;
  return () => {
    if (!sql) {
      try {
        if (!process.env.DATABASE_URL) throw new Error();
        sql = neon(process.env.DATABASE_URL);
      } catch {
        throw problem(503, 'The demo data service is not configured.');
      }
    }
    return sql;
  };
}

async function query(run) {
  try {
    return await run();
  } catch {
    // Driver errors may contain connection information. Never expose the original.
    throw problem(503, 'The demo data service is temporarily unavailable. Please try again.');
  }
}

/** Explicit setup; request handlers never run schema migrations. */
export async function migrate(providedSql) {
  const sql = connection(providedSql)();
  await query(() => sql`
    CREATE TABLE IF NOT EXISTS childcare_workspaces (
      id TEXT PRIMARY KEY,
      state JSONB NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      CONSTRAINT childcare_workspace_state_object CHECK (jsonb_typeof(state) = 'object'),
      CONSTRAINT childcare_workspace_revision_nonnegative CHECK (revision >= 0)
    )
  `);
  await query(() => sql`
    CREATE INDEX IF NOT EXISTS childcare_workspaces_expiry_idx
    ON childcare_workspaces (expires_at)
  `);
  await query(() => sql`
    CREATE TABLE IF NOT EXISTS childcare_rate_limits (
      key TEXT PRIMARY KEY,
      bucket BIGINT NOT NULL,
      count INTEGER NOT NULL CHECK (count > 0)
    )
  `);
  await query(() => sql`
    CREATE INDEX IF NOT EXISTS childcare_rate_limits_bucket_idx
    ON childcare_rate_limits (bucket)
  `);
  // This global ledger deliberately has no expiry or workspace relationship.
  // Request failures retain their reservation: an upstream timeout can still bill.
  await query(() => sql`
    CREATE TABLE IF NOT EXISTS childcare_ai_budget (
      key TEXT PRIMARY KEY,
      reserved_cents INTEGER NOT NULL CHECK (reserved_cents BETWEEN 0 AND 1000)
    )
  `);
}

/**
 * Hosted state repository. IDs are caller-created hashes, never cookie secrets.
 * Mutations may evaluate their synchronous callback up to five times. Callbacks
 * must only change their provided draft: no messages, I/O or outside mutations.
 * The successful revision check makes the entire draft visible atomically across
 * function instances. Root-level command history handles request idempotency.
 */
export function createPostgresRepository(providedSql) {
  const getSql = connection(providedSql);

  return {
    async create(id, state) {
      validateId(id);
      const serialized = serializeState(state);
      const sql = getSql();
      await query(() => sql`
        DELETE FROM childcare_workspaces
        WHERE id IN (
          SELECT id FROM childcare_workspaces
          WHERE expires_at <= CURRENT_TIMESTAMP
          ORDER BY expires_at LIMIT ${CLEANUP_LIMIT}
        )
      `);
      // Rate buckets are epoch seconds, so old keys can be bounded without
      // needing to know the per-key window. Windows are at most one day.
      await query(() => sql`
        DELETE FROM childcare_rate_limits
        WHERE key IN (
          SELECT key FROM childcare_rate_limits
          WHERE bucket < EXTRACT(EPOCH FROM CURRENT_TIMESTAMP)::BIGINT - ${WORKSPACE_TTL_SECONDS}
          ORDER BY bucket LIMIT ${CLEANUP_LIMIT}
        )
      `);
      const rows = await query(() => sql`
        INSERT INTO childcare_workspaces (id, state, revision, expires_at)
        VALUES (${id}, ${serialized}::JSONB, 0, CURRENT_TIMESTAMP + INTERVAL '7 days')
        ON CONFLICT (id) DO NOTHING
        RETURNING id
      `);
      if (!rows.length) throw problem(409, 'This workspace already exists.');
      return JSON.parse(serialized);
    },

    async read(id) {
      validateId(id);
      const sql = getSql();
      const rows = await query(() => sql`
        SELECT state FROM childcare_workspaces
        WHERE id = ${id} AND expires_at > CURRENT_TIMESTAMP
      `);
      return rows.length ? parseState(rows[0].state) : null;
    },

    async mutate(id, mutate) {
      validateId(id);
      const sql = getSql();
      for (let attempt = 0; attempt < MAX_MUTATION_ATTEMPTS; attempt += 1) {
        const rows = await query(() => sql`
          SELECT state, revision FROM childcare_workspaces
          WHERE id = ${id} AND expires_at > CURRENT_TIMESTAMP
        `);
        if (!rows.length) throw problem(404, 'This demo has expired. Start a new demo to continue.');
        const { serialized, result } = prepareMutation(rows[0].state, mutate);
        const updated = await query(() => sql`
          UPDATE childcare_workspaces
          SET state = ${serialized}::JSONB, revision = revision + 1
          WHERE id = ${id} AND revision = ${rows[0].revision}
            AND expires_at > CURRENT_TIMESTAMP
          RETURNING revision
        `);
        if (updated.length) return result;
      }
      throw problem(409, 'This workspace is being updated in another window. Please try again.');
    },

    async consumeRate(key, limit, windowSeconds) {
      validateRate(key, limit, windowSeconds);
      const sql = getSql();
      const rows = await query(() => sql`
        WITH settings AS (
          SELECT ${key}::TEXT AS key, ${windowSeconds}::INTEGER AS window_seconds,
            FLOOR(EXTRACT(EPOCH FROM CLOCK_TIMESTAMP()))::BIGINT AS current_second
        ), consumed AS (
          INSERT INTO childcare_rate_limits (key, bucket, count)
          SELECT key, (current_second / window_seconds) * window_seconds, 1 FROM settings WHERE TRUE
          ON CONFLICT (key) DO UPDATE SET
            bucket = EXCLUDED.bucket,
            count = CASE WHEN childcare_rate_limits.bucket = EXCLUDED.bucket
              THEN LEAST(childcare_rate_limits.count::BIGINT + 1, 2147483647)::INTEGER
              ELSE 1 END
          RETURNING bucket, count
        )
        SELECT consumed.count,
          GREATEST(1, consumed.bucket + settings.window_seconds - settings.current_second)::INTEGER AS retry_after
        FROM consumed CROSS JOIN settings
      `);
      return rateResult(Number(rows[0].count), limit, Number(rows[0].retry_after));
    },

    async reserveAiBudget() {
      const sql = getSql();
      // One statement serializes competing function instances on the shared row.
      // A failed/uncertain database response cannot authorize an upstream call.
      const rows = await query(() => sql`
        INSERT INTO childcare_ai_budget (key, reserved_cents)
        VALUES (${AI_BUDGET_KEY}, ${AI_BUDGET_RESERVATION_CENTS})
        ON CONFLICT (key) DO UPDATE SET
          reserved_cents = childcare_ai_budget.reserved_cents + ${AI_BUDGET_RESERVATION_CENTS}
        WHERE childcare_ai_budget.reserved_cents + ${AI_BUDGET_RESERVATION_CENTS} <= ${AI_BUDGET_LIMIT_CENTS}
        RETURNING reserved_cents
      `);
      return budgetResult(rows.length ? Number(rows[0].reserved_cents) : undefined);
    },
  };
}

/** Local/test implementation with identical copy, expiry and validation rules. */
export function createMemoryRepository({ now = Date.now } = {}) {
  const workspaces = new Map();
  const rates = new Map();
  let reservedAiCents = 0;
  const live = id => {
    const record = workspaces.get(id);
    return record && record.expiresAt > now() ? record : null;
  };

  function cleanup() {
    const current = now();
    let removed = 0;
    for (const [id, row] of workspaces) {
      if (row.expiresAt <= current && removed < CLEANUP_LIMIT) {
        workspaces.delete(id);
        removed += 1;
      }
    }
    removed = 0;
    for (const [key, row] of rates) {
      if (row.bucket < Math.floor(current / 1000) - WORKSPACE_TTL_SECONDS && removed < CLEANUP_LIMIT) {
        rates.delete(key);
        removed += 1;
      }
    }
  }

  return {
    async create(id, state) {
      validateId(id);
      const serialized = serializeState(state);
      cleanup();
      if (workspaces.has(id)) throw problem(409, 'This workspace already exists.');
      workspaces.set(id, { serialized, revision: 0, expiresAt: now() + WORKSPACE_TTL_SECONDS * 1000 });
      return JSON.parse(serialized);
    },

    async read(id) {
      validateId(id);
      const record = live(id);
      return record ? JSON.parse(record.serialized) : null;
    },

    async mutate(id, mutate) {
      validateId(id);
      const record = live(id);
      if (!record) throw problem(404, 'This demo has expired. Start a new demo to continue.');
      // No await occurs between the read and write, matching an atomic update in
      // this single-process implementation. The callback never receives storage.
      const { serialized, result } = prepareMutation(record.serialized, mutate);
      if (!live(id)) throw problem(404, 'This demo has expired. Start a new demo to continue.');
      record.serialized = serialized;
      record.revision += 1;
      return result;
    },

    async consumeRate(key, limit, windowSeconds) {
      validateRate(key, limit, windowSeconds);
      const second = Math.floor(now() / 1000);
      const bucket = Math.floor(second / windowSeconds) * windowSeconds;
      const old = rates.get(key);
      const count = old?.bucket === bucket ? Math.min(old.count + 1, 2147483647) : 1;
      rates.set(key, { bucket, count });
      return rateResult(count, limit, Math.max(1, bucket + windowSeconds - second));
    },

    async reserveAiBudget() {
      // No await between check and increment; all visitors share this repository.
      if (reservedAiCents + AI_BUDGET_RESERVATION_CENTS > AI_BUDGET_LIMIT_CENTS) return budgetResult(undefined);
      reservedAiCents += AI_BUDGET_RESERVATION_CENTS;
      return budgetResult(reservedAiCents);
    },
  };
}
