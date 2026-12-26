import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { Logger } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Client } from 'pg';
import { PrismaClient } from '../generated/prisma';
import { IngestService } from '../src/modules/ingest/ingest.service';

const cveId = 'CVE-2099-1234';

function service(db: PrismaClient, title: string) {
  const source = { getSourceDefinition: () => ({}) };
  const fixture = {
    cveId,
    title,
    description: 'Synthetic fixture',
    severity: 'high',
    cvssScore: 8,
    publishedAt: new Date('2026-01-01Z'),
    lastModifiedAt: new Date('2026-01-01Z'),
    rawSourceJson: {},
  };
  const args = [
    { ingestLookbackHours: 24, ingestMaxLookbackHours: 72 },
    { getClient: async () => db },
    { ...source, fetchRecent: async () => [fixture] },
    { ...source, fetchCatalog: async () => [] },
    { ...source, fetchScores: async () => [] },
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
          WHERE relation = '"Vulnerability"'::regclass AND NOT granted`,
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

async function main() {
  Logger.overrideLogger(false);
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
  let started = false;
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
    execFileSync('pg_ctl', [
      '-D',
      data,
      '-l',
      host + '/server.log',
      '-o',
      `-h '' -k ${host} -p 5432`,
      '-w',
      'start',
    ]);
    started = true;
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
  } finally {
    await Promise.allSettled([sql.end(), a.$disconnect(), b.$disconnect()]);
    if (started)
      execFileSync('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
    rmSync(host, { recursive: true, force: true });
  }
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Integration check failed',
  );
  process.exitCode = 1;
});
