"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PortfolioChatPanel } from "@/app/components/portfolio-chat-panel";
import { PortfolioToolsPanel } from "@/app/components/portfolio-tools-panel";

interface CrawlFailure {
  url: string;
  reason: string;
}

interface IngestSummary {
  portfolioId: string;
  submittedUrl: string;
  normalizedUrl: string;
  normalizedHost: string;
  pagesDiscovered: number;
  pagesCrawled: number;
  pagesSucceeded: number;
  chunksStored: number;
  failures: CrawlFailure[];
  alreadyIndexed: boolean;
  refreshed: boolean;
}

interface IngestStatusResponse {
  busy: boolean;
  activeCount: number;
  activeHost: string | null;
}

export function PortfolioChatbot() {
  const [urlInput, setUrlInput] = useState("");
  const [isIngesting, setIsIngesting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [ingestQueueBusy, setIngestQueueBusy] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [ingestResult, setIngestResult] = useState<IngestSummary | null>(null);
  const [copiedBotLink, setCopiedBotLink] = useState(false);

  const checkIngestStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/ingest/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as IngestStatusResponse | null;
      if (data && typeof data.busy === "boolean") {
        setIngestQueueBusy(data.busy);
      }
    } catch {
      // Ignore transient status polling error
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/ingest/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: IngestStatusResponse | null) => {
        if (active && data && typeof data.busy === "boolean") {
          setIngestQueueBusy(data.busy);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ingestQueueBusy || isIngesting || isRefreshing) return;
    const interval = setInterval(() => {
      void checkIngestStatus();
    }, 3000);
    return () => clearInterval(interval);
  }, [ingestQueueBusy, isIngesting, isRefreshing, checkIngestStatus]);

  async function runIngest(targetUrl: string, refresh: boolean) {
    setIngestError(null);
    setCopiedBotLink(false);
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsIngesting(true);
    }

    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl, refresh }),
      });

      const data = (await res.json().catch(() => null)) as
        | (IngestSummary & { error?: string })
        | null;

      if (res.status === 409) {
        setIngestQueueBusy(true);
      }

      if (!res.ok || !data || !data.portfolioId) {
        throw new Error(data?.error || `Failed to index portfolio (${res.status}).`);
      }

      setIngestResult(data);
    } catch (err) {
      setIngestError(
        err instanceof Error ? err.message : "Failed to index portfolio."
      );
    } finally {
      setIsIngesting(false);
      setIsRefreshing(false);
      void checkIngestStatus();
    }
  }

  function handleIngest(e: FormEvent) {
    e.preventDefault();
    if (ingestQueueBusy) return;
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setIngestError("Please enter a public portfolio URL.");
      return;
    }
    void runIngest(trimmed, false);
  }

  function handleRefresh() {
    if (!ingestResult || ingestQueueBusy) return;
    const targetUrl = urlInput.trim() || ingestResult.normalizedUrl;
    void runIngest(targetUrl, true);
  }

  async function handleCopyBotLink(portfolioId: string) {
    const shareUrl = `${window.location.origin}/bots/${portfolioId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedBotLink(true);
      setTimeout(() => setCopiedBotLink(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  const busy = isIngesting || isRefreshing;
  const submitDisabled = busy || ingestQueueBusy;
  const botPath = ingestResult ? `/bots/${ingestResult.portfolioId}` : null;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <img src="/android-chrome-192x192.png" className="h-12 w-12" alt="bots everywhere logo" />
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Portfolio AI Chatbot
              </h1>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Enter a public portfolio website URL to index its pages, embed it
              anywhere with{" "}
              <a
                href="https://bots-everywhere.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-zinc-400 underline-offset-2"
              >
                bots-everywhere
              </a>
              , and chat in the owner&apos;s first-person voice.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/docs"
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Docs
            </Link>
            <Link
              href="/customize"
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Customise Bot
            </Link>
          </div>
        </header>

        {/* Step 1: Portfolio URL ingestion */}
        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
          <form onSubmit={handleIngest} className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="portfolio-url" className="sr-only">
              Portfolio URL
            </label>
            <input
              id="portfolio-url"
              type="url"
              required
              placeholder="https://your-portfolio.example.com"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              disabled={busy}
              className="flex-1 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
            <button
              type="submit"
              disabled={submitDisabled}
              className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              {isIngesting
                ? "Checking / Indexing..."
                : ingestQueueBusy
                  ? "In queue..."
                  : "Build chatbot"}
            </button>
          </form>

          {ingestQueueBusy && !busy && (
            <div
              role="status"
              className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
            >
              Another website is currently being indexed — you&apos;re in queue.
              Submitting will unlock automatically as soon as it finishes.
            </div>
          )}

          {busy && (
            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
              {isRefreshing
                ? "Refreshing portfolio pages, regenerating embeddings, and updating chunks..."
                : "Checking existing index or crawling portfolio pages..."}
            </p>
          )}

          {ingestError && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              {ingestError}
            </div>
          )}

          {ingestResult && botPath && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm dark:border-emerald-900/50 dark:bg-emerald-950/30 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-medium text-emerald-900 dark:text-emerald-200">
                    {ingestResult.alreadyIndexed
                      ? `Already indexed: ${ingestResult.normalizedHost}`
                      : ingestResult.refreshed
                        ? `Refreshed ${ingestResult.normalizedHost}`
                        : `Indexed ${ingestResult.normalizedHost}`}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-emerald-800 dark:text-emerald-300">
                    {!ingestResult.alreadyIndexed && (
                      <>
                        <span>Pages read: {ingestResult.pagesSucceeded}</span>
                        <span>Pages crawled: {ingestResult.pagesCrawled}</span>
                        <span>Pages discovered: {ingestResult.pagesDiscovered}</span>
                      </>
                    )}
                    <span>Chunks stored: {ingestResult.chunksStored}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitDisabled}
                  onClick={handleRefresh}
                  className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-200 dark:hover:bg-emerald-950"
                >
                  {isRefreshing ? "Refreshing..." : "Refresh content"}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/80 pt-2.5 text-xs dark:border-emerald-900/50">
                <div className="flex flex-wrap items-center gap-2 text-emerald-900 dark:text-emerald-200">
                  <span>Direct bot link:</span>
                  <Link
                    href={botPath}
                    className="rounded bg-white/80 px-2 py-0.5 font-mono text-emerald-950 underline decoration-emerald-500 underline-offset-2 hover:bg-white dark:bg-zinc-900/80 dark:text-emerald-100"
                  >
                    {botPath}
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyBotLink(ingestResult.portfolioId)}
                  className="rounded border border-emerald-300/80 bg-white/80 px-2.5 py-1 text-xs font-medium text-emerald-900 transition-colors hover:bg-white dark:border-emerald-800 dark:bg-zinc-900/80 dark:text-emerald-200"
                >
                  {copiedBotLink ? "Copied!" : "Copy link"}
                </button>
              </div>

              {ingestResult.failures.length > 0 && (
                <details className="text-xs text-zinc-600 dark:text-zinc-400">
                  <summary className="cursor-pointer select-none">
                    {ingestResult.failures.length} page(s) skipped or failed
                  </summary>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4">
                    {ingestResult.failures.map((f, idx) => (
                      <li key={`${f.url}-${idx}`} className="break-all">
                        {f.url}: {f.reason}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
        </section>

        {/* Step 2: Chat interface */}
        <PortfolioChatPanel
          key={ingestResult?.portfolioId ?? "empty"}
          portfolioId={ingestResult?.portfolioId ?? null}
          normalizedHost={ingestResult?.normalizedHost}
        />

        {/* Step 3: Index specific page & embed widget */}
        {ingestResult && (
          <PortfolioToolsPanel
            portfolioId={ingestResult.portfolioId}
            normalizedHost={ingestResult.normalizedHost}
            onChunksUpdated={(totalChunks) =>
              setIngestResult((prev) =>
                prev ? { ...prev, chunksStored: totalChunks } : prev
              )
            }
          />
        )}
      </main>
    </div >
  );
}
