import type {
  CollectedVulnerability,
  EpssScoreEntry,
  KevCatalogEntry,
  ProcessedVulnerabilitySnapshot,
} from './ingest.types';

export type StoredSource = Omit<CollectedVulnerability, 'rawSourceJson'> & {
  rawSourceJson: Record<string, unknown> | null;
  isKev: boolean;
  epssScore: number | null;
  epssPercentile: number | null;
  epssHistory: Pick<EpssScoreEntry, 'observedAt' | 'score' | 'percentile'>[];
  advisories: { publishedAt: Date | null }[];
};

// KEV-only placeholders use the listing date, not an NVD revision.
function keepStoredBody(
  stored: StoredSource,
  incoming: ProcessedVulnerabilitySnapshot,
) {
  const placeholder = stored.rawSourceJson?.source === 'cisa-kev';
  const fallback = incoming.rawSourceJson.source === 'cisa-kev';
  if (placeholder !== fallback) return fallback;
  return stored.lastModifiedAt > incoming.lastModifiedAt;
}

export function resolveSource(
  incoming: ProcessedVulnerabilitySnapshot,
  stored: StoredSource | null,
  kev: KevCatalogEntry | undefined,
  observations: EpssScoreEntry[],
) {
  const retained = stored && keepStoredBody(stored, incoming);
  const body = retained ? stored : incoming;
  const listed = stored?.advisories[0]?.publishedAt;
  const olderListing = kev && listed && new Date(kev.dateAdded) < listed;
  const isKev =
    stored && (olderListing || (retained && !kev))
      ? stored.isKev
      : incoming.isKev;

  let latest = stored?.epssHistory[0];
  for (const observation of observations) {
    if (!latest || observation.observedAt >= latest.observedAt)
      latest = observation;
  }

  return {
    body,
    retained,
    advisory: olderListing ? undefined : kev,
    isKev,
    epssScore: latest?.score ?? stored?.epssScore ?? null,
    epssPercentile: latest?.percentile ?? stored?.epssPercentile ?? null,
  };
}
