import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { Logger } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Client } from 'pg';
import { PrismaClient } from '../generated/prisma';
import { IngestService } from '../src/modules/ingest/ingest.service';
import { WatchlistRepository } from '../src/modules/watchlist/watchlist.repository';
import type { PrismaService } from '../src/infra/prisma/prisma.service';

const cveId = 'CVE-2099-1234';

const nextId = 'CVE-2099-1235';

function service(
  db: PrismaClient,
  title: string,
  nextTitle?: string,
  firstId = cveId,
  day = '2026-01-01',
  options: { kevOnly?: boolean; score?: number } = {},
) {
  const source = { getSourceDefinition: () => ({}) };
  const fixture = {
    cveId: firstId,
    title,
    description: 'Synthetic fixture',
    severity: 'high',
    cvssScore: 8,
    publishedAt: new Date('2026-01-01Z'),
    lastModifiedAt: new Date(day + 'Z'),
    rawSourceJson: {},
  };
  const args = [
    { ingestLookbackHours: 24, ingestMaxLookbackHours: 72 },
    { getClient: async () => db },
    {
      ...source,
      fetchRecent: async () =>
        options.kevOnly
          ? []
          : nextTitle
            ? [fixture, { ...fixture, cveId: nextId, title: nextTitle }]
            : [fixture],
    },
    {
      ...source,
      fetchCatalog: async () =>
        nextTitle
          ? [cveId, nextId].map((id) => ({
              cveId: id,
              vulnerabilityName: 'fixture ' + day,
              shortDescription: 'fixture',
              dateAdded: day,
            }))
          : [],
    },
    {
      ...source,
      fetchScores: async () =>
        nextTitle
          ? [cveId, nextId].map((id) => ({
              cveId: id,
              observedAt: fixture.lastModifiedAt,
              score: options.score ?? 0.1,
              percentile: options.score ?? 0.3,
            }))
          : [],
    },
  ] as unknown as ConstructorParameters<typeof IngestService>;
  return new IngestService(...args);
}

async function snapshot(db: PrismaClient) {
  return db.vulnerability.findUniqueOrThrow({
    where: { cveId },
    include: { watchMatches: { orderBy: { matchedValue: 'asc' } } },
  });
}

async function checkWrites(sql: Client, a: PrismaClient, b: PrismaClient) {
  await a.watchlistEntry.createMany({
    data: ['alpha', 'beta', 'gamma', 'blocked'].map((value) => ({
      type: 'keyword' as const,
      value,
    })),
  });

  // Hold both writers before their first insert, not just before fetching.
  await sql.query('BEGIN');
  await sql.query('LOCK TABLE "Vulnerability" IN SHARE MODE');
  const writes = Promise.allSettled([
    service(a, 'alpha beta').syncRecent(),
    service(b, 'gamma').syncRecent(),
  ]);
  try {
    const deadline = Date.now() + 4000;
    for (;;) {
      const result = await sql.query<{ waiting: number }>(
        `SELECT count(DISTINCT pid)::int AS waiting FROM pg_locks
          WHERE NOT granted AND (relation = '"Vulnerability"'::regclass OR locktype = 'advisory')
          HAVING bool_or(relation = '"Vulnerability"'::regclass) AND bool_or(locktype = 'advisory')`,
      );
      if (result.rows[0]?.waiting === 2) break;
      assert(Date.now() < deadline, 'Expected two overlapping writers');
      await delay(20);
    }
  } finally {
    await sql.query('ROLLBACK');
  }
  const counts = (await writes).map((result) => {
    if (result.status === 'rejected') throw result.reason;
    return result.value.counts.watchMatches;
  });
  assert.deepEqual(counts, [2, 1]);
  const current = await snapshot(a);
  assert.equal(await a.vulnerability.count(), 1);
  assert(['alpha beta', 'gamma'].includes(current.title));
  assert.deepEqual(
    current.watchMatches.map((m) => m.matchedValue),
    current.title.split(' '),
  );
  console.log('PASS concurrent insert and consistent winner');

  const repeat = service(a, 'alpha beta');
  for (let run = 0; run < 2; run++) {
    assert.equal((await repeat.syncRecent()).counts.watchMatches, 2);
    assert.deepEqual(
      (await snapshot(a)).watchMatches.map((m) => m.matchedValue),
      ['alpha', 'beta'],
    );
  }
  console.log('PASS repeat without duplicates');

  const previous = await snapshot(a);
  await sql.query(
    `ALTER TABLE "WatchMatch" ADD CONSTRAINT reject_fixture CHECK ("matchedValue" <> 'blocked')`,
  );
  const failing = service(b, 'blocked');
  await assert.rejects(failing.syncRecent(), /reject_fixture/);
  assert.deepEqual(
    await snapshot(a),
    previous,
    'Parent and matches must roll back together',
  );
  console.log('PASS rollback after delete');

  await sql.query('ALTER TABLE "WatchMatch" DROP CONSTRAINT reject_fixture');
  assert.equal((await failing.syncRecent()).counts.watchMatches, 1);
  assert.deepEqual(
    (await snapshot(a)).watchMatches.map((m) => m.matchedValue),
    ['blocked'],
  );
  assert.equal((await service(b, 'none').syncRecent()).counts.watchMatches, 0);
  assert.equal((await snapshot(a)).watchMatches.length, 0);
  console.log('PASS recovery and empty replacement');
}

async function waitForLock(sql: Client, kind: 'advisory' | 'transactionid') {
  const deadline = Date.now() + 3500;
  while (Date.now() < deadline) {
    const result = await sql.query(
      'SELECT 1 FROM pg_locks WHERE NOT granted AND locktype = $1',
      [kind],
    );
    if (result.rowCount) return;
    await delay(10);
  }
  assert.fail('Expected a waiting ' + kind + ' lock');
}

async function checkContention(sql: Client, a: PrismaClient, b: PrismaClient) {
  const previous = await snapshot(a);
  await sql.query('BEGIN');
  await sql.query(
    `SELECT 1 FROM "WatchlistEntry" WHERE value = 'gamma' FOR UPDATE`,
  );
  const pending = Promise.allSettled([
    service(a, 'gamma', 'independent').syncRecent(),
  ]);
  try {
    await waitForLock(sql, 'transactionid');
    const [result] = await Promise.race([
      pending,
      delay(6500, undefined, { ref: false }).then(() => {
        throw new Error('blocked sync did not return');
      }),
    ]);
    assert.equal(result.status, 'rejected');
    assert.match(String(result.reason), /lock timeout|55P03/);
    assert.deepEqual(await snapshot(b), previous);
    assert.equal(
      (await b.vulnerability.findUniqueOrThrow({ where: { cveId: nextId } }))
        .title,
      'independent',
    );
    assert.deepEqual(
      (await b.advisory.findMany()).map((r) => r.vulnerabilityCveId),
      [nextId],
    );
    assert.deepEqual(
      (await b.epssScore.findMany()).map((r) => r.vulnerabilityCveId),
      [nextId],
    );
    console.log(
      'PASS sustained contention preserves previous CVE and saves later CVE and histories',
    );
  } finally {
    await sql.query('ROLLBACK');
    await pending;
  }
}

async function checkRecovery(sql: Client, a: PrismaClient, b: PrismaClient) {
  await sql.query('BEGIN');
  await sql.query(
    `SELECT 1 FROM "Vulnerability" WHERE "cveId" = $1 FOR UPDATE`,
    [cveId],
  );
  const pending = Promise.allSettled([
    service(a, 'gamma', 'recovery').syncRecent(),
  ]);
  try {
    await waitForLock(sql, 'transactionid');
    const deadline = Date.now() + 4000;
    while (
      !(await b.vulnerability.count({
        where: { cveId: nextId, title: 'recovery' },
      }))
    ) {
      assert(Date.now() < deadline, 'Later CVE was blocked by the earlier row');
      await delay(10);
    }
  } finally {
    await sql.query('ROLLBACK');
  }
  const [result] = await pending;
  if (result.status === 'rejected') throw result.reason;
  assert.equal(result.value.status, 'completed');
  assert.equal(result.value.counts.watchMatches, 1);
  assert.equal((await snapshot(a)).title, 'gamma');
  assert.equal(await a.advisory.count(), 2);
  assert.equal(await a.epssScore.count(), 2);
  console.log(
    'PASS retry recovers after a locked parent without duplicate history',
  );
}

async function checkEnable(sql: Client, a: PrismaClient, b: PrismaClient) {
  const entry = await a.watchlistEntry.create({
    data: { type: 'keyword', value: 'newly-enabled', enabled: false },
  });
  await sql.query('BEGIN');
  await sql.query(
    `SELECT 1 FROM "WatchlistEntry" WHERE value = 'gamma' FOR UPDATE`,
  );
  const older = Promise.allSettled([
    service(a, 'gamma', entry.value).syncRecent(),
  ]);
  try {
    await waitForLock(sql, 'transactionid');
    await b.watchlistEntry.update({
      where: { id: entry.id },
      data: { enabled: true },
    });
    await service(b, entry.value, undefined, nextId).syncRecent();
    assert.equal(
      await b.watchMatch.count({ where: { watchlistEntryId: entry.id } }),
      1,
    );
  } finally {
    await sql.query('ROLLBACK');
  }
  const [outcome] = await older;
  if (outcome.status === 'rejected') throw outcome.reason;
  const saved = await b.vulnerability.findUniqueOrThrow({
    where: { cveId: nextId },
    include: { watchMatches: true },
  });
  assert.deepEqual(
    saved.watchMatches.map((m) => m.watchlistEntryId),
    [entry.id],
  );
  assert.equal(saved.riskScore, 75);
  assert.equal(outcome.value.counts.watchMatches, 2);
  console.log('PASS older batch retains a newly enabled match');
}

async function checkStaleRetry(sql: Client, a: PrismaClient, b: PrismaClient) {
  // Pause the next CVE between the timeout and the retry of the first.
  await sql.query(`
    CREATE FUNCTION pause_second() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM pg_advisory_xact_lock(143);
      RETURN NEW;
    END $$;
    CREATE TRIGGER pause_second BEFORE UPDATE ON "Vulnerability"
      FOR EACH ROW WHEN (NEW.title = 'pause-second') EXECUTE FUNCTION pause_second();
  `);
  await sql.query(`
    BEGIN;
    SELECT pg_advisory_xact_lock(143);
    SELECT 1 FROM "WatchlistEntry" WHERE value = 'gamma' FOR UPDATE;
  `);
  const older = Promise.allSettled([
    service(a, 'gamma', 'pause-second', cveId, '2026-02-01').syncRecent(),
  ]);
  try {
    await waitForLock(sql, 'transactionid');
    await waitForLock(sql, 'advisory');
    await service(
      b,
      'newly-enabled',
      undefined,
      cveId,
      '2026-03-01',
    ).syncRecent();
  } finally {
    await sql.query('ROLLBACK');
    await sql.query('DROP TRIGGER pause_second ON "Vulnerability"');
  }
  const [outcome] = await older;
  if (outcome.status === 'rejected') throw outcome.reason;
  const saved = await snapshot(b);
  assert.equal(saved.title, 'newly-enabled');
  assert.deepEqual(saved.lastModifiedAt, new Date('2026-03-01Z'));
  assert.deepEqual(
    saved.watchMatches.map((m) => m.matchedValue),
    ['newly-enabled'],
  );
  console.log('PASS delayed retry retains newer source and matches');
}

async function checkHistory(sql: Client, a: PrismaClient) {
  const before = await a.vulnerability.findUniqueOrThrow({
    where: { cveId: nextId },
  });
  await sql.query(
    `ALTER TABLE "WatchMatch" ADD CONSTRAINT reject_second CHECK ("matchedValue" <> 'blocked')`,
  );
  try {
    await assert.rejects(
      service(a, 'healthy', 'blocked', cveId, '2026-04-01').syncRecent(),
      /reject_second/,
    );
  } finally {
    await sql.query('ALTER TABLE "WatchMatch" DROP CONSTRAINT reject_second');
  }
  assert.deepEqual(
    await a.vulnerability.findUniqueOrThrow({ where: { cveId: nextId } }),
    before,
  );
  assert.equal((await snapshot(a)).title, 'healthy');
  assert.deepEqual(
    (
      await a.epssScore.findMany({
        where: { observedAt: new Date('2026-04-01Z') },
      })
    ).map((row) => row.vulnerabilityCveId),
    [cveId],
  );
  assert.deepEqual(
    (await a.advisory.findMany({ where: { title: 'fixture 2026-04-01' } })).map(
      (row) => row.vulnerabilityCveId,
    ),
    [cveId],
  );
  console.log('PASS non-lock failure retains successful CVE histories');
}

async function checkSources(a: PrismaClient) {
  await service(a, 'unused', 'unused', cveId, '2026-05-01', {
    kevOnly: true,
    score: 0.98,
  }).syncRecent();
  const current = await snapshot(a);
  assert.equal(current.title, 'healthy');
  assert.deepEqual(current.lastModifiedAt, new Date('2026-04-01Z'));
  assert.equal(current.epssScore, 0.98);
  assert.equal(current.riskScore, 85);
  await service(a, 'gamma', 'other', cveId, '2026-03-15').syncRecent();
  const retained = await snapshot(a);
  assert.equal(retained.title, 'healthy');
  assert.equal(retained.watchMatches.length, 0);
  assert.equal(retained.riskScore, 85);
  assert.equal(retained.epssScore, 0.98);
  assert.equal(
    await a.epssScore.count({
      where: { vulnerabilityCveId: cveId, observedAt: new Date('2026-03-15Z') },
    }),
    1,
  );
  assert.equal(
    (
      await a.advisory.findFirstOrThrow({
        where: { vulnerabilityCveId: cveId },
      })
    ).title,
    'fixture 2026-05-01',
  );
  await service(a, 'updated', undefined, cveId, '2026-06-01').syncRecent();
  assert.equal((await snapshot(a)).epssScore, 0.98);
  console.log(
    'PASS independent NVD, KEV and EPSS dates and missing observation',
  );
}

async function checkHistoryRollback(sql: Client, a: PrismaClient) {
  const before = await snapshot(a);
  const previous = await a.advisory.findFirstOrThrow({
    where: { vulnerabilityCveId: cveId },
  });
  await sql.query(
    `ALTER TABLE "EpssScore" ADD CONSTRAINT reject_history CHECK ("vulnerabilityCveId" <> 'CVE-2099-1234' OR score <> 0.5)`,
  );
  try {
    await assert.rejects(
      service(a, 'gamma', 'other-success', cveId, '2026-07-01', {
        score: 0.5,
      }).syncRecent(),
      /reject_history/,
    );
  } finally {
    await sql.query('ALTER TABLE "EpssScore" DROP CONSTRAINT reject_history');
  }
  assert.deepEqual(await snapshot(a), before);
  assert.deepEqual(
    await a.advisory.findFirstOrThrow({ where: { vulnerabilityCveId: cveId } }),
    previous,
  );
  assert.equal(
    (await a.vulnerability.findUniqueOrThrow({ where: { cveId: nextId } }))
      .title,
    'other-success',
  );
  assert.deepEqual(
    (
      await a.epssScore.findMany({
        where: { observedAt: new Date('2026-07-01Z') },
      })
    ).map((row) => row.vulnerabilityCveId),
    [nextId],
  );
  console.log(
    'PASS EPSS failure rolls back only its CVE, matches and advisory',
  );
}

async function checkPromotion(sql: Client, a: PrismaClient) {
  // Start without parent rows so both initially come only from the KEV catalog.
  await sql.query('DELETE FROM "Vulnerability"');
  await service(a, 'unused', 'unused', cveId, '2026-08-01', {
    kevOnly: true,
    score: 0.6,
  }).syncRecent();
  assert.equal((await snapshot(a)).title, 'fixture 2026-08-01');
  await service(
    a,
    'authoritative',
    undefined,
    cveId,
    '2026-07-01',
  ).syncRecent();
  const promoted = await snapshot(a);
  assert.equal(promoted.title, 'authoritative');
  assert.deepEqual(promoted.lastModifiedAt, new Date('2026-07-01Z'));
  assert.equal(promoted.epssScore, 0.6);
  await service(a, 'unused', 'unused', cveId, '2026-08-01', {
    kevOnly: true,
    score: 0.9,
  }).syncRecent();
  const corrected = await snapshot(a);
  assert.equal(corrected.title, 'authoritative');
  assert.equal(corrected.epssScore, 0.9);
  assert.equal(
    await a.epssScore.count({ where: { vulnerabilityCveId: cveId } }),
    1,
  );
  console.log(
    'PASS NVD replaces placeholder and same-date EPSS correction stays unique',
  );
}

async function checkAdminDelete(sql: Client, a: PrismaClient, b: PrismaClient) {
  const admin = new WatchlistRepository({
    getClient: async () => b,
  } as unknown as PrismaService);
  await service(a, 'alpha beta').syncRecent();
  const id = (
    await b.watchlistEntry.findFirstOrThrow({ where: { value: 'alpha' } })
  ).id;

  // Pause after the old match is removed, before the FK check on reinsertion.
  await sql.query(`
    CREATE FUNCTION pause_replacement() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM pg_advisory_xact_lock(142);
      RETURN NULL;
    END $$;
    CREATE TRIGGER pause_replacement AFTER DELETE ON "WatchMatch"
      FOR EACH STATEMENT EXECUTE FUNCTION pause_replacement();
    SELECT pg_advisory_lock(142);
  `);
  const ingest = Promise.allSettled([service(a, 'alpha beta').syncRecent()]);
  let removal;
  try {
    await waitForLock(sql, 'advisory');
    removal = Promise.allSettled([admin.deleteEntry(id)]);
    await waitForLock(sql, 'transactionid');
  } finally {
    await sql.query('SELECT pg_advisory_unlock(142)');
  }
  for (const result of [...(await ingest), ...(await removal)]) {
    if (result.status === 'rejected') throw result.reason;
  }
  await sql.query('DROP TRIGGER pause_replacement ON "WatchMatch"');
  assert.equal(await b.watchlistEntry.findUnique({ where: { id } }), null);
  assert.deepEqual(
    (await snapshot(a)).watchMatches.map((m) => m.matchedValue),
    ['beta'],
  );
  console.log('PASS admin deletion during match replacement');

  // The batch can still see the uncommitted entry while loading candidates.
  await sql.query('BEGIN');
  await sql.query(`DELETE FROM "WatchlistEntry" WHERE value = 'beta'`);
  const pending = Promise.allSettled([service(a, 'beta').syncRecent()]);
  try {
    await waitForLock(sql, 'transactionid');
  } finally {
    await sql.query('COMMIT');
  }
  const [outcome] = await pending;
  if (outcome.status === 'rejected') throw outcome.reason;
  assert.equal(outcome.value.counts.watchMatches, 0);
  const saved = await snapshot(a);
  assert.equal(saved.title, 'beta');
  assert.equal(saved.watchMatches.length, 0);
  assert.equal(saved.riskScore, 10);
  console.log('PASS deletion before ingest drops stale match and bonus');
}

type Cluster = {
  start: () => void;
  stop: () => void;
  stopped: () => boolean;
  remove: () => void;
};

async function withServer(cluster: Cluster, run: () => Promise<void>) {
  const failures: unknown[] = [];
  try {
    cluster.start();
    await run();
  } catch (error) {
    failures.push(error);
  }

  // pg_ctl -w can time out after spawning the postmaster.
  try {
    try {
      cluster.stop();
    } catch (error) {
      if (!cluster.stopped()) throw error;
    }
    cluster.remove();
  } catch (error) {
    failures.push(error);
    throw new AggregateError(failures, 'PostgreSQL test cleanup failed', {
      cause: failures[0],
    });
  }
  if (failures.length) throw failures[0];
}

async function checkStartupFailure() {
  const timeout = new Error('simulated start timeout');
  const shutdown = new Error('simulated stop failure');
  for (const state of ['running', 'never started', 'unknown']) {
    const calls: string[] = [];
    const result = withServer(
      {
        start() {
          throw timeout;
        },
        stop() {
          calls.push('stop');
          if (state !== 'running') throw shutdown;
        },
        stopped: () => state === 'never started',
        remove() {
          calls.push('remove');
        },
      },
      async () => assert.fail('must not run after failed startup'),
    );
    if (state === 'unknown') {
      await assert.rejects(
        result,
        (error: unknown) =>
          error instanceof AggregateError &&
          error.cause === timeout &&
          error.errors[1] === shutdown,
      );
      assert.deepEqual(calls, ['stop']);
    } else {
      await assert.rejects(result, (error: unknown) => error === timeout);
      assert.deepEqual(calls, ['stop', 'remove']);
    }
  }
  console.log('PASS startup failure and unconfirmed shutdown');
}

async function main() {
  Logger.overrideLogger(false);
  await checkStartupFailure();
  // A private Unix socket only. Never use the application's connection URLs.
  const host = mkdtempSync('/tmp/radar-pg-');
  const data = host + '/data';
  const config = {
    host,
    port: 5432,
    user: 'radar_fixture',
    database: 'postgres',
  };
  const sql = new Client(config);
  const a = new PrismaClient({ adapter: new PrismaPg(config) });
  const b = new PrismaClient({ adapter: new PrismaPg(config) });
  const remove = () => rmSync(host, { recursive: true, force: true });
  try {
    execFileSync('initdb', [
      '-D',
      data,
      '-U',
      config.user,
      '--auth-local=trust',
      '--auth-host=reject',
      '--no-locale',
      '-E',
      'UTF8',
    ]);
  } catch (error) {
    remove();
    throw error;
  }
  await withServer(
    {
      start: () =>
        execFileSync('pg_ctl', [
          '-D',
          data,
          '-l',
          host + '/server.log',
          '-o',
          `-h '' -k ${host} -p 5432`,
          '-w',
          'start',
        ]),
      stop: () =>
        execFileSync('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']),
      // Only status 3 means no server; a failed probe is not proof of shutdown.
      stopped: () => spawnSync('pg_ctl', ['-D', data, 'status']).status === 3,
      remove,
    },
    async () => {
      try {
        await sql.connect();
        const schema = execFileSync(
          'prisma',
          [
            'migrate',
            'diff',
            '--from-empty',
            '--to-schema',
            'prisma/schema.prisma',
            '--script',
          ],
          { encoding: 'utf8' },
        );
        await sql.query(schema);
        await checkWrites(sql, a, b);
        await checkAdminDelete(sql, a, b);
        await checkContention(sql, a, b);
        await checkRecovery(sql, a, b);
        await checkEnable(sql, a, b);
        await checkStaleRetry(sql, a, b);
        await checkHistory(sql, a);
        await checkSources(a);
        await checkHistoryRollback(sql, a);
        await checkPromotion(sql, a);
      } finally {
        await Promise.allSettled([sql.end(), a.$disconnect(), b.$disconnect()]);
      }
    },
  );
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Integration check failed',
  );
  process.exitCode = 1;
});
