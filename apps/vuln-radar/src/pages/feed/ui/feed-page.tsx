import {
  keepPreviousData,
  queryOptions,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import type { FeedSearch } from "@/shared/api/feed-search";
import { useDebounce } from "use-debounce";
import { searchFeed } from "@/shared/api/radar";
import { runtimeConfig } from "@/shared/config/runtime";
import { useI18n } from "@/shared/i18n/i18n-provider";
import { summarizeFeedItems, type FeedFilters } from "../model/feed-filters";
import { searchWithFilters } from "../model/feed-search";
import { FeedPagination } from "./feed-pagination";
import { FeedFilterBar } from "./feed-filter-bar";
import { FeedSummaryStrip } from "./feed-summary-strip";
import { FeedVulnerabilityCard } from "./feed-vulnerability-card";

const FEED_REFRESH_INTERVAL_MS = 60_000;

interface PageChange {
  from: string;
  page: number;
  trigger: HTMLButtonElement;
  keepRetryVisible: boolean;
  displayedPage: Awaited<ReturnType<typeof searchFeed>>;
}

function feedQueryOptions(request: FeedSearch) {
  return queryOptions({
    queryKey: ["radar", "feed", "search", request],
    queryFn: ({ signal }) => searchFeed(request, signal),
  });
}

export function FeedPage() {
  const { formatDateTime, t } = useI18n();
  const search = useSearch({ from: "/feed" });
  const navigate = useNavigate({ from: "/feed" });
  const queryClient = useQueryClient();
  const location = useLocation({ select: (current) => current.href });
  const [debouncedQuery] = useDebounce(search.q, 300);
  const [pageChange, setPageChange] = useState<PageChange | null>(null);
  const pageRetryButton = useRef<HTMLButtonElement>(null);
  const activePageChange = pageChange?.from === location ? pageChange : null;
  if (pageChange && !activePageChange) setPageChange(null);
  const request = { ...search, q: debouncedQuery };
  const filters: FeedFilters = { ...search, query: search.q };
  const setFilters = (next: FeedFilters) => {
    setPageChange(null);
    void navigate({
      search: searchWithFilters(next),
      replace: next.query !== filters.query,
      resetScroll: false,
    });
  };
  const feedQuery = useQuery({
    ...feedQueryOptions(request),
    placeholderData: keepPreviousData,
    // Give the user-requested page priority over background refreshes.
    refetchInterval: activePageChange ? false : FEED_REFRESH_INTERVAL_MS,
    ...(activePageChange && { refetchOnReconnect: false }),
  });
  const displayedPage = activePageChange?.displayedPage ?? feedQuery.data;

  const requestedPage = useQuery({
    ...feedQueryOptions({
      ...request,
      page: activePageChange?.page ?? search.page,
    }),
    enabled: activePageChange !== null,
  });
  const pageChangeBusy =
    activePageChange !== null &&
    (requestedPage.isFetching || !requestedPage.isError);
  const loadedPage =
    requestedPage.isSuccess && !requestedPage.isFetching
      ? requestedPage.data
      : undefined;

  // The URL and the rendered list continue to represent the loaded page until
  // a requested page has successfully entered the query cache.
  useEffect(() => {
    if (!activePageChange || !loadedPage) return;

    if (document.activeElement === pageRetryButton.current) {
      activePageChange.trigger.focus();
    }
    const page = loadedPage.pagination.page;
    if (page !== activePageChange.page) {
      // The server may clamp a stale page count after the result set shrinks.
      const { queryKey } = feedQueryOptions({ ...search, page });
      queryClient.setQueryData(queryKey, loadedPage);
    }
    // Keep the old page paused until the router commits the new location.
    const navigation = navigate({
      search: { ...search, page },
      replace: page === search.page,
      resetScroll: false,
    });
    if (page === search.page) {
      // A server clamp to the current page does not change the location.
      void navigation.then(() => {
        setPageChange((current) =>
          current === activePageChange ? null : current,
        );
      });
    }
  }, [activePageChange, loadedPage, navigate, queryClient, search]);

  function retryPageChange() {
    if (!activePageChange || pageChangeBusy) return;
    setPageChange({ ...activePageChange, keepRetryVisible: true });
    void requestedPage.refetch({ cancelRefetch: false });
  }

  function changePage(page: number, trigger: HTMLButtonElement) {
    if (activePageChange?.page === page) {
      retryPageChange();
      return;
    }
    if (!displayedPage) return;
    setPageChange({
      from: location,
      page,
      trigger,
      keepRetryVisible: false,
      displayedPage,
    });
  }

  useEffect(() => {
    const effectivePage = feedQuery.data?.pagination.page;
    if (
      // An already in-flight refresh can still resolve into the query cache.
      !activePageChange &&
      !feedQuery.isPlaceholderData &&
      search.q === debouncedQuery &&
      effectivePage !== undefined &&
      effectivePage !== search.page
    ) {
      void navigate({
        search: { ...search, page: effectivePage },
        replace: true,
      });
    }
  }, [
    activePageChange,
    feedQuery.data,
    feedQuery.isPlaceholderData,
    search,
    debouncedQuery,
    navigate,
  ]);

  const updatingResults =
    feedQuery.isPlaceholderData || search.q !== debouncedQuery;
  const currentPagination = displayedPage?.pagination;
  const pageStatus = currentPagination
    ? t("feed.pageStatus", {
        page: currentPagination.page,
        pages: Math.max(1, currentPagination.totalPages),
        total: currentPagination.total,
      })
    : "";
  const resultStatus =
    currentPagination?.total === 0
      ? t("feed.resultCount", { count: 0 })
      : pageStatus;

  // Mount the live region before the first result is available.
  const withResultStatus = (content: ReactNode) => (
    <>
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {updatingResults ? "" : resultStatus}
      </div>
      {content}
    </>
  );

  if (!displayedPage && feedQuery.isLoading) {
    return withResultStatus(<FeedLoadingState />);
  }

  if (!displayedPage) {
    return withResultStatus(<FeedErrorState onRetry={feedQuery.refetch} />);
  }

  const { items: filteredItems, pagination } = displayedPage;
  const stats = summarizeFeedItems(filteredItems);

  return withResultStatus(
    <section className="mx-auto grid w-full max-w-[1280px] gap-5">
      <header className="flex flex-col items-start justify-between gap-4 rounded-sm border border-radar-border/70 bg-radar-panel px-5 py-5 shadow-[0_20px_48px_rgba(0,0,0,0.22)] backdrop-blur lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-[0.72rem] font-bold uppercase tracking-[0.18em] text-radar-copy/70">
            {t("feed.heroEyebrow")}
          </p>
          <h1 className="mt-2 max-w-[820px] font-display text-[clamp(2rem,4vw,3rem)] font-bold tracking-[-0.05em] text-white">
            {t("feed.heroTitle")}
          </h1>
          <p className="mt-3 max-w-[68ch] text-sm leading-6 text-radar-copy/72">
            {t("feed.heroBody")}
          </p>
        </div>
        <div className="grid gap-2 font-mono text-[0.72rem] text-radar-copy/70">
          <span className="rounded-sm border border-radar-border bg-radar-panel-strong px-3 py-2">
            {runtimeConfig.apiBasePath}/feed
          </span>
          <span
            className="rounded-sm border border-radar-success/24 bg-radar-success/10 px-3 py-2 text-radar-success"
            title={displayedPage.dataSource.message}
          >
            {displayedPage.dataSource.kind.toUpperCase()}
          </span>
        </div>
      </header>

      {feedQuery.error && (
        <aside className="flex flex-col gap-3 rounded-sm border border-radar-warning/35 bg-radar-warning/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p role="status" className="text-sm leading-6 text-radar-warning">
            {t("feed.refreshError")}
          </p>
          <button
            type="button"
            disabled={feedQuery.isFetching}
            onClick={() => void feedQuery.refetch()}
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-sm border border-radar-warning/40 px-3 text-sm text-radar-warning transition hover:bg-radar-warning/10 disabled:cursor-wait disabled:opacity-60"
          >
            {feedQuery.isFetching ? t("common.refreshing") : t("common.retry")}
          </button>
        </aside>
      )}

      <FeedFilterBar
        pending={updatingResults}
        pendingLabel={t("common.refreshing")}
        filters={filters}
        labels={{
          all: t("feed.filterAll"),
          kevOnly: t("feed.filterKevOnly"),
          priority: t("feed.filterPriority"),
          searchLabel: t("feed.searchLabel"),
          searchPlaceholder: t("feed.searchPlaceholder"),
          severity: t("feed.filterSeverity"),
          title: t("feed.filterTitle"),
          resultCount: t("feed.resultCount"),
        }}
        onFiltersChange={setFilters}
        resultCount={pagination.total}
      />

      {/* Retain the layout while a filter click can finish an IME composition. */}
      <div className={updatingResults ? "contents invisible" : "contents"}>
        <FeedSummaryStrip
          labels={{
            total: t("feed.summaryTotal"),
            p0: t("feed.summaryP0"),
            kev: t("feed.summaryKev"),
            watchlistMatches: t("feed.summaryWatchlistMatches"),
          }}
          stats={stats}
        />
      </div>

      <FeedPagination
        pagination={pagination}
        busy={updatingResults || feedQuery.isFetching || pageChangeBusy}
        statusLabel={
          updatingResults || pageChangeBusy
            ? t("common.refreshing")
            : pageStatus
        }
        onPageChange={changePage}
      />

      {activePageChange &&
        (requestedPage.isError || activePageChange.keepRetryVisible) && (
          <aside className="flex flex-col gap-3 rounded-sm border border-radar-warning/35 bg-radar-warning/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className="text-sm leading-6 text-radar-warning">
              {pageChangeBusy
                ? t("common.refreshing")
                : t("feed.pageChangeError", { page: activePageChange.page })}
            </p>
            <button
              ref={pageRetryButton}
              type="button"
              aria-disabled={pageChangeBusy}
              onClick={retryPageChange}
              className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-sm border border-radar-warning/40 px-3 text-sm text-radar-warning transition hover:bg-radar-warning/10 aria-disabled:cursor-wait aria-disabled:opacity-60"
            >
              {t("common.retry")}
            </button>
          </aside>
        )}

      <div
        className={updatingResults ? "contents invisible" : "contents"}
        inert={updatingResults}
      >
        {filteredItems.length > 0 ? (
          <div className="grid gap-3">
            {filteredItems.map((item) => (
              <FeedVulnerabilityCard
                key={item.cveId}
                item={item}
                formatDateTime={formatDateTime}
                labels={{
                  detail: t("common.detail"),
                  epss: t("feed.epss"),
                  freshness: t("feed.freshness"),
                  freshnessStatuses: {
                    aging: t("domain.freshness.aging"),
                    fresh: t("domain.freshness.fresh"),
                    stale: t("domain.freshness.stale"),
                    unknown: t("domain.freshness.unknown"),
                  },
                  kev: t("feed.kev"),
                  noWatchlistMatch: t("feed.noWatchlistMatch"),
                  reliability: t("feed.reliability"),
                  reliabilityLevels: {
                    high: t("domain.reliability.high"),
                    low: t("domain.reliability.low"),
                    medium: t("domain.reliability.medium"),
                    unknown: t("domain.reliability.unknown"),
                    verified: t("domain.reliability.verified"),
                  },
                  updated: t("feed.updated"),
                }}
              />
            ))}
          </div>
        ) : (
          <article className="rounded-sm border border-radar-border/70 bg-radar-panel px-5 py-8 text-center">
            <p className="font-mono text-[0.72rem] font-bold uppercase tracking-[0.18em] text-radar-copy/60">
              {t("feed.emptyEyebrow")}
            </p>
            <h2 className="mt-3 font-display text-2xl font-semibold tracking-[-0.04em] text-white">
              {t("feed.emptyTitle")}
            </h2>
            <p className="mx-auto mt-3 max-w-[52ch] text-sm leading-6 text-radar-copy/70">
              {t("feed.emptyBody")}
            </p>
          </article>
        )}
      </div>
    </section>,
  );
}

function FeedLoadingState() {
  const { t } = useI18n();

  return (
    <section className="mx-auto grid w-full max-w-[1280px] gap-5">
      <article className="rounded-sm border border-radar-border/70 bg-radar-panel px-5 py-5">
        <p className="font-mono text-[0.72rem] font-bold uppercase tracking-[0.18em] text-radar-copy/70">
          {t("feed.loadingEyebrow")}
        </p>
        <div className="mt-4 h-10 w-full max-w-[640px] motion-safe:animate-pulse rounded-sm bg-radar-panel-muted" />
        <div className="mt-3 h-4 w-full max-w-[520px] motion-safe:animate-pulse rounded-sm bg-radar-panel-muted" />
      </article>
      {Array.from({ length: 4 }, (_, index) => (
        <article
          key={`feed-loading-${index}`}
          className="rounded-sm border border-radar-border/70 bg-radar-panel px-4 py-4"
        >
          <div className="flex gap-2">
            <div className="h-8 w-14 motion-safe:animate-pulse rounded-sm bg-radar-panel-muted" />
            <div className="h-8 w-24 motion-safe:animate-pulse rounded-sm bg-radar-panel-muted" />
          </div>
          <div className="mt-4 h-6 w-[72%] motion-safe:animate-pulse rounded-sm bg-radar-panel-muted" />
          <div className="mt-3 h-4 w-36 motion-safe:animate-pulse rounded-sm bg-radar-panel-muted" />
        </article>
      ))}
    </section>
  );
}

function FeedErrorState({
  onRetry,
}: {
  onRetry: () => void | Promise<unknown>;
}) {
  const { t } = useI18n();

  return (
    <section className="mx-auto grid w-full max-w-[1280px] gap-5">
      <article className="rounded-sm border border-radar-critical/35 bg-radar-panel px-5 py-5 shadow-[0_20px_48px_rgba(0,0,0,0.24)]">
        <p className="font-mono text-[0.72rem] font-bold uppercase tracking-[0.18em] text-radar-critical">
          {t("feed.errorEyebrow")}
        </p>
        <h1 className="mt-3 font-display text-2xl font-semibold tracking-[-0.04em] text-white">
          {t("feed.errorTitle")}
        </h1>
        <p className="mt-3 max-w-[62ch] text-sm leading-6 text-radar-copy/72">
          {t("feed.errorBody")}
        </p>
        <button
          type="button"
          className="mt-5 inline-flex min-h-10 items-center justify-center rounded-sm border border-radar-primary/26 bg-radar-critical/10 px-4 text-sm font-medium text-radar-primary transition-colors motion-safe:transition motion-safe:hover:-translate-y-px hover:bg-radar-critical/15"
          onClick={() => void onRetry()}
        >
          {t("common.retry")}
        </button>
      </article>
    </section>
  );
}
