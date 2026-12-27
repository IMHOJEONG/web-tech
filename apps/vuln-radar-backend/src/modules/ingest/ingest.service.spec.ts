import { BadRequestException } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { EpssCollector } from './collectors/epss/epss.collector';
import { KevCollector } from './collectors/kev/kev.collector';
import { NvdCollector } from './collectors/nvd/nvd.collector';
import { IngestService } from './ingest.service';

describe('IngestService', () => {
  const createAppConfigService = (
    overrides?: Partial<{
      ingestLookbackHours: number;
      ingestMaxLookbackHours: number;
      ingestSourceTimeoutMs: number;
    }>,
  ) =>
    ({
      ingestLookbackHours: overrides?.ingestLookbackHours ?? 24,
      ingestMaxLookbackHours: overrides?.ingestMaxLookbackHours ?? 240,
      ingestSourceTimeoutMs: overrides?.ingestSourceTimeoutMs ?? 60_000,
    }) as AppConfigService;

  const createClient = () => {
    // No write delegates on the root: a write outside the transaction must fail.
    const tx = {
      watchlistEntry: {
        findMany: jest.fn(
          async (): Promise<Array<{ id: string; value: string }>> => [],
        ),
      },
      $queryRaw: jest.fn(
        async (): Promise<Array<{ id: string; value: string }>> => [],
      ),
      vulnerability: {
        findUnique: jest.fn(async () => null),
        upsert: jest.fn(),
      },
      advisory: { upsert: jest.fn() },
      epssScore: { upsert: jest.fn() },
      watchMatch: {
        deleteMany: jest.fn(),
        createMany: jest.fn(async ({ data }: { data: unknown[] }) => ({
          count: data.length,
        })),
      },
    };
    return {
      tx,
      $transaction: jest.fn(
        async (write: (transaction: typeof tx) => Promise<number>) => write(tx),
      ),
    };
  };

  const createSourceDefinition = (id: string) => ({
    id,
    name: id,
    kind: 'polling' as const,
    endpoint: `https://example.com/${id}`,
    note: `${id} source`,
  });

  it('keeps processing database writes when EPSS times out', async () => {
    const client = createClient();
    const service = new IngestService(
      createAppConfigService(),
      {
        getClient: jest.fn(async () => client),
      } as unknown as PrismaService,
      {
        fetchRecent: jest.fn(async () => [
          {
            cveId: 'CVE-2026-0001',
            title: 'Test vulnerability',
            description: 'A vulnerability that still needs EPSS.',
            severity: 'high',
            cvssScore: 8.8,
            publishedAt: new Date('2026-09-01T00:00:00.000Z'),
            lastModifiedAt: new Date('2026-09-01T00:00:00.000Z'),
            rawSourceJson: {
              source: 'nvd',
            },
          },
        ]),
        getSourceDefinition: jest.fn(() => createSourceDefinition('nvd')),
      } as unknown as NvdCollector,
      {
        fetchCatalog: jest.fn(async () => []),
        getSourceDefinition: jest.fn(() => createSourceDefinition('kev')),
      } as unknown as KevCollector,
      {
        fetchScores: jest.fn(async () => {
          throw new Error('The operation was aborted due to timeout');
        }),
        getSourceDefinition: jest.fn(() => createSourceDefinition('epss')),
      } as unknown as EpssCollector,
    );

    const response = await service.syncRecent(24);

    expect(response.status).toBe('partial');
    expect(response.failures).toEqual([
      {
        sourceId: 'epss',
        stage: 'fetch_scores',
        message: 'The operation was aborted due to timeout',
        fatal: false,
      },
    ]);
    expect(response.counts.processedVulnerabilities).toBe(1);
    expect(client.$transaction).toHaveBeenCalledTimes(1);
    expect(client.tx.watchMatch.deleteMany).toHaveBeenCalledWith({
      where: { vulnerabilityCveId: 'CVE-2026-0001' },
    });
    expect(client.tx.watchMatch.createMany).not.toHaveBeenCalled();
    expect(client.tx.vulnerability.upsert).toHaveBeenCalledTimes(1);
    expect(
      client.tx.vulnerability.upsert.mock.calls[0]?.[0].update,
    ).not.toHaveProperty('epssScore');
    expect(
      client.tx.vulnerability.upsert.mock.calls[0]?.[0].update,
    ).not.toHaveProperty('riskScore');
  });

  it('keeps the next CVE independent and propagates a replacement failure', async () => {
    const client = createClient();
    client.tx.watchlistEntry.findMany.mockResolvedValue([
      { id: 'a', value: 'alpha' },
      { id: 'b', value: 'Beta' },
    ]);
    const source = {
      getSourceDefinition: () => createSourceDefinition('fixture'),
    };
    const service = new IngestService(
      createAppConfigService(),
      { getClient: async () => client } as unknown as PrismaService,
      {
        ...source,
        fetchRecent: async () => [
          {
            cveId: 'CVE-2099-0001',
            title: 'Alpha beta',
            description: '',
            rawSourceJson: {},
          },
          {
            cveId: 'CVE-2099-0002',
            title: 'Other',
            description: '',
            rawSourceJson: {},
          },
        ],
      } as unknown as NvdCollector,
      { ...source, fetchCatalog: async () => [] } as unknown as KevCollector,
      { ...source, fetchScores: async () => [] } as unknown as EpssCollector,
    );
    const { vulnerability, watchMatch, $queryRaw } = client.tx;
    $queryRaw.mockResolvedValue([
      { id: 'a', value: 'alpha' },
      { id: 'b', value: 'Beta' },
    ]);
    watchMatch.createMany.mockRejectedValueOnce(new Error('injected failure'));
    await expect(service.syncRecent()).rejects.toThrow('injected failure');
    expect(client.$transaction).toHaveBeenCalledTimes(2);
    expect(vulnerability.upsert.mock.calls).toMatchObject([
      [{ where: { cveId: 'CVE-2099-0001' } }],
      [{ where: { cveId: 'CVE-2099-0002' } }],
    ]);
    expect(watchMatch.createMany).toHaveBeenCalledTimes(1);
    expect($queryRaw.mock.invocationCallOrder[1]).toBeLessThan(
      vulnerability.findUnique.mock.invocationCallOrder[0]!,
    );
    expect($queryRaw).toHaveBeenCalledWith(expect.any(Array), ['a', 'b']);
    expect($queryRaw.mock.invocationCallOrder[1]).toBeLessThan(
      client.tx.watchlistEntry.findMany.mock.invocationCallOrder[0]!,
    );
    expect($queryRaw.mock.invocationCallOrder[2]).toBeLessThan(
      vulnerability.upsert.mock.invocationCallOrder[0]!,
    );
    expect(vulnerability.upsert.mock.invocationCallOrder[0]).toBeLessThan(
      watchMatch.deleteMany.mock.invocationCallOrder[0]!,
    );
    expect(watchMatch.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(
      watchMatch.createMany.mock.invocationCallOrder[0]!,
    );
    expect(watchMatch.createMany).toHaveBeenCalledWith({
      data: [
        {
          vulnerabilityCveId: 'CVE-2099-0001',
          watchlistEntryId: 'a',
          matchedValue: 'alpha',
        },
        {
          vulnerabilityCveId: 'CVE-2099-0001',
          watchlistEntryId: 'b',
          matchedValue: 'Beta',
        },
      ],
    });
    client.$transaction.mockClear();
    client.tx.watchlistEntry.findMany.mockClear();
    watchMatch.createMany.mockClear();
    const result = await service.syncRecent();
    expect(result.counts).toMatchObject({
      processedVulnerabilities: 2,
      watchMatches: 2,
    });
    expect(client.$transaction).toHaveBeenCalledTimes(2);
    expect(client.tx.watchlistEntry.findMany).toHaveBeenCalledTimes(2);
    expect(client.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'ReadCommitted',
    });
    expect(watchMatch.deleteMany).toHaveBeenLastCalledWith({
      where: { vulnerabilityCveId: 'CVE-2099-0002' },
    });
    expect(watchMatch.createMany).toHaveBeenCalledTimes(1);
    // An entry disappeared and the other was renamed while the writer waited.
    $queryRaw.mockResolvedValue([{ id: 'b', value: 'renamed' }]);
    const changed = await service.syncRecent();
    expect(changed.counts.watchMatches).toBe(0);
    expect(watchMatch.createMany).toHaveBeenCalledTimes(1);
    expect(vulnerability.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { cveId: 'CVE-2099-0001' },
        update: expect.objectContaining({ riskScore: 0 }),
      }),
    );
  });

  it('rejects backfills larger than the configured maximum lookback window', async () => {
    const service = new IngestService(
      createAppConfigService({
        ingestMaxLookbackHours: 72,
      }),
      {
        getClient: jest.fn(async () => createClient()),
      } as unknown as PrismaService,
      {
        fetchRecent: jest.fn(),
        getSourceDefinition: jest.fn(() => createSourceDefinition('nvd')),
      } as unknown as NvdCollector,
      {
        fetchCatalog: jest.fn(),
        getSourceDefinition: jest.fn(() => createSourceDefinition('kev')),
      } as unknown as KevCollector,
      {
        fetchScores: jest.fn(),
        getSourceDefinition: jest.fn(() => createSourceDefinition('epss')),
      } as unknown as EpssCollector,
    );

    await expect(service.syncRecent(240)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
