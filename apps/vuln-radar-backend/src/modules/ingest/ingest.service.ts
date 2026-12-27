import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { calculateRiskScore } from '../../shared/lib/risk-score';
import type { RadarPriority } from '../../shared/types/radar';
import { EpssCollector } from './collectors/epss/epss.collector';
import { KevCollector } from './collectors/kev/kev.collector';
import { NvdCollector } from './collectors/nvd/nvd.collector';
import { IngestObservation } from './ingest-observation';
import { resolveSource, type StoredSource } from './ingest-freshness';
import {
  ExternalApiSource,
  IngestSourceFailure,
  IngestSourceId,
  IngestStatusResponse,
  IngestSyncResponse,
  ProcessedVulnerabilitySnapshot,
} from './ingest.types';

type SourceCollectionResult<T> =
  | {
      data: T;
      failure: null;
    }
  | {
      data: null;
      failure: IngestSourceFailure;
    };

function isLockTimeout(error: unknown): boolean {
  // Prisma wraps raw SQL (P2010) and model writes differently.
  if (!error || typeof error !== 'object') return false;
  const { code, cause, meta } = error as {
    code?: string;
    cause?: { originalCode?: string };
    meta?: {
      code?: string;
      driverAdapterError?: { cause?: { originalCode?: string } };
    };
  };
  return (
    code === '55P03' ||
    cause?.originalCode === '55P03' ||
    (code === 'P2010' &&
      (meta?.code === '55P03' ||
        meta?.driverAdapterError?.cause?.originalCode === '55P03'))
  );
}

type DbWatchlistEntry = {
  id: string;
  type: 'vendor' | 'product' | 'ecosystem' | 'keyword';
  value: string;
  enabled: boolean;
};

type DbIngestStatusVulnerability = {
  priority: RadarPriority;
  lastModifiedAt: Date;
  updatedAt: Date;
};

type DbIngestStatusAdvisory = {
  publishedAt: Date | null;
};

type DbIngestStatusEpssScore = {
  observedAt: Date;
};

@Injectable()
export class IngestService {
  private readonly logger = new Logger(IngestService.name);
  private readonly observation = new IngestObservation();

  constructor(
    private readonly appConfigService: AppConfigService,
    private readonly prismaService: PrismaService,
    private readonly nvdCollector: NvdCollector,
    private readonly kevCollector: KevCollector,
    private readonly epssCollector: EpssCollector,
  ) {}

  getSources(): ExternalApiSource[] {
    return [
      this.nvdCollector.getSourceDefinition(),
      this.kevCollector.getSourceDefinition(),
      this.epssCollector.getSourceDefinition(),
    ];
  }

  async getStatus(): Promise<IngestStatusResponse> {
    const checkedAt = new Date().toISOString();
    const client = await this.prismaService.getClient();

    if (!client) {
      return {
        observation: this.observation.snapshot(),
        checkedAt,
        mode: 'pull',
        storage: 'unavailable',
        note: 'Database client is not ready, so live ingest freshness cannot be derived yet.',
        scheduler: {
          enabled: this.appConfigService.ingestSchedulerEnabled,
          intervalMinutes: this.appConfigService.ingestSyncIntervalMinutes,
          lookbackHours: this.appConfigService.ingestLookbackHours,
          maxLookbackHours: this.appConfigService.ingestMaxLookbackHours,
          sourceTimeoutMs: this.appConfigService.ingestSourceTimeoutMs,
          syncOnStartup: this.appConfigService.ingestSyncOnStartup,
        },
        nvd: this.getNvdStatusConfig(),
        sources: this.getSources(),
        latest: {
          databaseUpdatedAt: null,
          upstreamLastModifiedAt: null,
          kevCatalogAddedAt: null,
          epssObservedAt: null,
        },
        counts: {
          vulnerabilities: 0,
          p0: 0,
          p1: 0,
          kevAdvisories: 0,
          enabledWatchlistEntries: 0,
        },
      };
    }

    const [vulnerabilities, kevAdvisories, epssScores, watchlistEntries] =
      await Promise.all([
        client.vulnerability.findMany({
          select: {
            priority: true,
            lastModifiedAt: true,
            updatedAt: true,
          },
        }),
        client.advisory.findMany({
          where: {
            source: 'cisa-kev',
          },
          select: {
            publishedAt: true,
          },
        }),
        client.epssScore.findMany({
          select: {
            observedAt: true,
          },
        }),
        client.watchlistEntry.findMany({
          where: {
            enabled: true,
          },
          select: {
            id: true,
            type: true,
            value: true,
            enabled: true,
          },
        }),
      ]);

    const typedVulnerabilities =
      vulnerabilities as DbIngestStatusVulnerability[];
    const typedKevAdvisories = kevAdvisories as DbIngestStatusAdvisory[];
    const typedEpssScores = epssScores as DbIngestStatusEpssScore[];
    const typedWatchlistEntries = watchlistEntries as DbWatchlistEntry[];

    const latestDatabaseUpdatedAt = typedVulnerabilities.reduce<Date | null>(
      (latest, vulnerability) =>
        !latest || vulnerability.updatedAt > latest
          ? vulnerability.updatedAt
          : latest,
      null,
    );
    const latestUpstreamModifiedAt = typedVulnerabilities.reduce<Date | null>(
      (latest, vulnerability) =>
        !latest || vulnerability.lastModifiedAt > latest
          ? vulnerability.lastModifiedAt
          : latest,
      null,
    );
    const latestKevPublishedAt = typedKevAdvisories.reduce<Date | null>(
      (latest, advisory) =>
        advisory.publishedAt && (!latest || advisory.publishedAt > latest)
          ? advisory.publishedAt
          : latest,
      null,
    );
    const latestEpssObservedAt = typedEpssScores.reduce<Date | null>(
      (latest, score) =>
        !latest || score.observedAt > latest ? score.observedAt : latest,
      null,
    );

    return {
      observation: this.observation.snapshot(),
      checkedAt,
      mode: 'pull',
      storage: 'database',
      note: 'Sources are pulled by manual or scheduled runs. Source dates, fetch results and database application are separate observations.',
      scheduler: {
        enabled: this.appConfigService.ingestSchedulerEnabled,
        intervalMinutes: this.appConfigService.ingestSyncIntervalMinutes,
        lookbackHours: this.appConfigService.ingestLookbackHours,
        maxLookbackHours: this.appConfigService.ingestMaxLookbackHours,
        sourceTimeoutMs: this.appConfigService.ingestSourceTimeoutMs,
        syncOnStartup: this.appConfigService.ingestSyncOnStartup,
      },
      nvd: this.getNvdStatusConfig(),
      sources: this.getSources(),
      latest: {
        databaseUpdatedAt: latestDatabaseUpdatedAt?.toISOString() ?? null,
        upstreamLastModifiedAt: latestUpstreamModifiedAt?.toISOString() ?? null,
        kevCatalogAddedAt: latestKevPublishedAt?.toISOString() ?? null,
        epssObservedAt: latestEpssObservedAt?.toISOString() ?? null,
      },
      counts: {
        vulnerabilities: typedVulnerabilities.length,
        p0: typedVulnerabilities.filter(
          (vulnerability) => vulnerability.priority === 'P0',
        ).length,
        p1: typedVulnerabilities.filter(
          (vulnerability) => vulnerability.priority === 'P1',
        ).length,
        kevAdvisories: typedKevAdvisories.length,
        enabledWatchlistEntries: typedWatchlistEntries.length,
      },
    };
  }

  async syncRecent(lookbackHours?: number): Promise<IngestSyncResponse> {
    const effectiveLookbackHours =
      lookbackHours ?? this.appConfigService.ingestLookbackHours;
    if (effectiveLookbackHours > this.appConfigService.ingestMaxLookbackHours) {
      throw new BadRequestException(
        `lookbackHours must be less than or equal to ${this.appConfigService.ingestMaxLookbackHours}.`,
      );
    }
    if (this.observation.running) {
      throw new ConflictException(
        'An ingest sync is already running in this process.',
      );
    }
    this.observation.start();
    try {
      const result = await this.performSync(effectiveLookbackHours);
      this.observation.finish(result.status);
      return result;
    } catch (error) {
      this.observation.finish('failed');
      throw error;
    }
  }

  private async performSync(
    effectiveLookbackHours: number,
  ): Promise<IngestSyncResponse> {
    const client = await this.prismaService.getClient();

    if (!client) {
      throw new Error(
        'Database client is not ready. Sync requires a live database connection.',
      );
    }

    const startedAt = new Date();
    this.logger.log(
      `Ingest sync started: lookbackHours=${effectiveLookbackHours}, sourceTimeoutMs=${this.appConfigService.ingestSourceTimeoutMs}`,
    );

    const failures: IngestSourceFailure[] = [];
    const [nvdResult, kevResult] = await Promise.all([
      this.collectSource('nvd', 'fetch_recent', () =>
        this.nvdCollector.fetchRecent(effectiveLookbackHours),
      ),
      this.collectSource('kev', 'fetch_catalog', () =>
        this.kevCollector.fetchCatalog(),
      ),
    ]);

    if (nvdResult.failure) {
      failures.push(nvdResult.failure);
    }

    if (kevResult.failure) {
      failures.push(kevResult.failure);
    }

    if (!nvdResult.data && !kevResult.data) {
      throw new Error(
        `Ingest sync failed before processing any primary source: ${failures
          .map((failure) => `${failure.sourceId}:${failure.message}`)
          .join(', ')}`,
      );
    }

    const nvdVulnerabilities = nvdResult.data ?? [];
    const kevEntries = kevResult.data ?? [];
    const hasKevData = kevResult.data !== null;

    const vulnerabilityMap = new Map<string, ProcessedVulnerabilitySnapshot>();

    for (const vulnerability of nvdVulnerabilities) {
      const existing = vulnerabilityMap.get(vulnerability.cveId);
      if (existing && existing.lastModifiedAt > vulnerability.lastModifiedAt)
        continue;
      vulnerabilityMap.set(vulnerability.cveId, {
        cveId: vulnerability.cveId,
        title: vulnerability.title,
        description: vulnerability.description,
        severity: vulnerability.severity,
        cvssScore: vulnerability.cvssScore,
        epssScore: null,
        epssPercentile: null,
        isKev: false,
        matchedValues: [],
        riskScore: 0,
        priority: 'P3',
        publishedAt: vulnerability.publishedAt,
        lastModifiedAt: vulnerability.lastModifiedAt,
        rawSourceJson: vulnerability.rawSourceJson,
      });
    }

    const listings = new Map<string, (typeof kevEntries)[number]>();
    for (const entry of kevEntries) {
      const previous = listings.get(entry.cveId);
      if (!previous || previous.dateAdded <= entry.dateAdded)
        listings.set(entry.cveId, entry);
    }
    for (const kevEntry of listings.values()) {
      const existing = vulnerabilityMap.get(kevEntry.cveId);

      if (existing) {
        existing.isKev = true;
        continue;
      }

      vulnerabilityMap.set(kevEntry.cveId, {
        cveId: kevEntry.cveId,
        title: kevEntry.vulnerabilityName,
        description: kevEntry.shortDescription,
        severity: null,
        cvssScore: null,
        epssScore: null,
        epssPercentile: null,
        isKev: true,
        matchedValues: [],
        riskScore: 0,
        priority: 'P3',
        publishedAt: new Date(`${kevEntry.dateAdded}T00:00:00.000Z`),
        lastModifiedAt: new Date(`${kevEntry.dateAdded}T00:00:00.000Z`),
        rawSourceJson: {
          source: 'cisa-kev',
          vendorProject: kevEntry.vendorProject,
          product: kevEntry.product,
          requiredAction: kevEntry.requiredAction,
          dueDate: kevEntry.dueDate,
        },
      });
    }

    if (vulnerabilityMap.size === 0) this.observation.sourceSkipped('epss');
    const epssResult: SourceCollectionResult<
      Awaited<ReturnType<EpssCollector['fetchScores']>>
    > =
      vulnerabilityMap.size === 0
        ? { data: [], failure: null }
        : await this.collectSource('epss', 'fetch_scores', () =>
            this.epssCollector.fetchScores([...vulnerabilityMap.keys()]),
          );

    if (epssResult.failure) {
      failures.push(epssResult.failure);
    }

    const epssScores = epssResult.data ?? [];
    const hasEpssData = epssResult.data !== null;
    const shouldUpdateRiskFields = hasKevData && hasEpssData;

    const byCve = new Map<string, typeof epssScores>();
    for (const observation of epssScores) {
      const scores = byCve.get(observation.cveId) ?? [];
      scores.push(observation);
      byCve.set(observation.cveId, scores);
    }

    const save = (vulnerability: ProcessedVulnerabilitySnapshot) => {
      const { cveId } = vulnerability;
      const observations = byCve.get(cveId) ?? [];
      return client.$transaction(
        async (tx) => {
          // Serialize even first inserts. ReadCommitted takes a fresh snapshot
          // for the next statement after the previous writer releases the key.
          await tx.$queryRaw`SELECT set_config('lock_timeout', '1s', true)`;
          await tx.$queryRaw`
            SELECT 1 FROM pg_advisory_xact_lock(
              hashtextextended('vuln-radar:ingest:' || ${vulnerability.cveId}::text, 0)
            )
          `;
          const stored = (await tx.vulnerability.findUnique({
            where: { cveId },
            include: {
              epssHistory: { orderBy: { observedAt: 'desc' }, take: 1 },
              advisories: {
                where: { source: 'cisa-kev', externalId: `kev-${cveId}` },
                select: { publishedAt: true },
                take: 1,
              },
            },
          })) as StoredSource | null;
          const { body, retained, advisory, isKev, epssScore, epssPercentile } =
            resolveSource(
              vulnerability,
              stored,
              listings.get(cveId),
              observations,
            );
          const searchableText =
            `${body.title} ${body.description} ${JSON.stringify(body.rawSourceJson)}`.toLowerCase();
          const entries = (await tx.watchlistEntry.findMany({
            where: { enabled: true },
            select: { id: true, value: true },
          })) as Pick<DbWatchlistEntry, 'id' | 'value'>[];
          const candidates = entries
            .filter((entry) =>
              searchableText.includes(entry.value.toLowerCase()),
            )
            .map((entry) => entry.id);
          // Take the admin delete's parent-before-child lock order. A delete
          // that already won must not leave an obsolete FK or score bonus.
          const locked = candidates.length
            ? await tx.$queryRaw<Array<{ id: string; value: string }>>`
                SELECT "id", "value" FROM "WatchlistEntry"
                WHERE "id" = ANY(${candidates}::text[]) AND "enabled"
                ORDER BY "id" FOR SHARE
              `
            : [];
          const matches = locked
            .filter((entry) =>
              searchableText.includes(entry.value.toLowerCase()),
            )
            .map((entry) => ({
              vulnerabilityCveId: vulnerability.cveId,
              watchlistEntryId: entry.id,
              matchedValue: entry.value,
            }));
          const { score: riskScore, priority } = calculateRiskScore({
            ...body,
            isKev,
            epssPercentile,
            matchedValues: matches.map((match) => match.matchedValue),
          });
          const {
            title,
            description,
            severity,
            cvssScore,
            publishedAt,
            lastModifiedAt,
            rawSourceJson,
          } = body;
          const fields = {
            title,
            description,
            severity,
            cvssScore,
            publishedAt,
            lastModifiedAt,
            rawSourceJson,
          };
          await tx.vulnerability.upsert({
            where: { cveId },
            update: {
              ...(retained ? {} : fields),
              ...(hasEpssData ? { epssScore, epssPercentile } : {}),
              ...(hasKevData ? { isKev } : {}),
              ...(shouldUpdateRiskFields ? { riskScore, priority } : {}),
            },
            create: {
              cveId,
              ...fields,
              epssScore,
              epssPercentile,
              isKev,
              riskScore,
              priority,
            },
          });
          await tx.watchMatch.deleteMany({
            where: { vulnerabilityCveId: vulnerability.cveId },
          });
          const count = matches.length
            ? (await tx.watchMatch.createMany({ data: matches })).count
            : 0;
          if (advisory) {
            const source = 'cisa-kev';
            const externalId = `kev-${cveId}`;
            const listingDate = new Date(`${advisory.dateAdded}T00:00:00.000Z`);
            const data = {
              title: advisory.vulnerabilityName,
              summary: advisory.shortDescription,
              sourceUrl:
                'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
              publishedAt: listingDate,
              lastModifiedAt: listingDate,
              rawSourceJson: advisory,
            };
            await tx.advisory.upsert({
              where: {
                vulnerabilityCveId_source_externalId: {
                  vulnerabilityCveId: cveId,
                  source,
                  externalId,
                },
              },
              update: data,
              create: {
                vulnerabilityCveId: cveId,
                source,
                externalId,
                ...data,
              },
            });
          }
          for (const { observedAt, score, percentile } of observations) {
            await tx.epssScore.upsert({
              where: {
                vulnerabilityCveId_observedAt: {
                  vulnerabilityCveId: cveId,
                  observedAt,
                },
              },
              update: { score, percentile },
              create: {
                vulnerabilityCveId: cveId,
                observedAt,
                score,
                percentile,
              },
            });
          }
          return count;
        },
        { isolationLevel: 'ReadCommitted' },
      );
    };

    let watchMatchCount = 0;
    const delayed: ProcessedVulnerabilitySnapshot[] = [];
    const failed = new Map<string, unknown>();
    // Retry only rolled-back lock waits, in new transactions after other CVEs.
    for (const retry of [false, true]) {
      for (const vulnerability of retry ? delayed : vulnerabilityMap.values()) {
        try {
          watchMatchCount += await save(vulnerability);
        } catch (error) {
          if (!retry && isLockTimeout(error)) {
            delayed.push(vulnerability);
          } else {
            failed.set(vulnerability.cveId, error);
          }
        }
      }
    }

    if (failed.size === 1) throw failed.values().next().value;
    if (failed.size > 1)
      throw new AggregateError(
        failed.values(),
        'Multiple CVE transactions failed',
      );

    const completedAt = new Date();
    const status = failures.length > 0 ? 'partial' : 'completed';

    this.logger.log(
      `Ingest sync ${status}: processed=${vulnerabilityMap.size}, nvd=${nvdVulnerabilities.length}, kev=${kevEntries.length}, epss=${epssScores.length}, failures=${failures.length}`,
    );

    return {
      status,
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString(),
      lookbackHours: effectiveLookbackHours,
      failures,
      sources: this.getSources(),
      counts: {
        nvdVulnerabilities: nvdVulnerabilities.length,
        kevEntries: kevEntries.length,
        epssScores: epssScores.length,
        watchMatches: watchMatchCount,
        processedVulnerabilities: vulnerabilityMap.size,
      },
    };
  }

  private getNvdStatusConfig(): IngestStatusResponse['nvd'] {
    return {
      requestMaxRetries: this.appConfigService.nvdRequestMaxRetries,
      requestPageDelayMs: this.appConfigService.nvdRequestPageDelayMs,
      requestRetryDelayMs: this.appConfigService.nvdRequestRetryDelayMs,
      resultsPerPage: this.appConfigService.nvdResultsPerPage,
    };
  }

  private async collectSource<T>(
    sourceId: IngestSourceId,
    stage: string,
    task: () => Promise<T>,
  ): Promise<SourceCollectionResult<T>> {
    const startedAt = Date.now();
    this.observation.sourceStarted(sourceId);

    try {
      const data = await task();
      this.observation.sourceSucceeded(sourceId);
      this.logger.log(
        `Ingest source completed: source=${sourceId}, stage=${stage}, durationMs=${
          Date.now() - startedAt
        }`,
      );

      return {
        data,
        failure: null,
      };
    } catch (error) {
      this.observation.sourceFailed(sourceId);
      const message =
        error instanceof Error ? error.message : 'Unknown source error';

      this.logger.warn(
        `Ingest source failed: source=${sourceId}, stage=${stage}, durationMs=${
          Date.now() - startedAt
        }, error=${message}`,
      );

      return {
        data: null,
        failure: {
          sourceId,
          stage,
          message,
          fatal: false,
        },
      };
    }
  }
}
