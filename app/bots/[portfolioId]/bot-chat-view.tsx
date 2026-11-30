"use client";

import Link from "next/link";
import { useState } from "react";
import { PortfolioChatPanel } from "@/app/components/portfolio-chat-panel";
import { PortfolioToolsPanel } from "@/app/components/portfolio-tools-panel";
import { DEFAULT_WIDGET_CONFIG } from "@/lib/widget-config";

export interface BotPortfolioViewData {
  portfolioId: string;
  normalizedUrl: string;
  normalizedHost: string;
  chunksStored: number;
}

export function BotChatView({
  initialPortfolio,
}: {
  initialPortfolio: BotPortfolioViewData;
}) {
  const [portfolio, setPortfolio] = useState(initialPortfolio);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  async function handleRefresh() {
    setIsRefreshing(true);
    setRefreshError(null);
    setRefreshMessage(null);

    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: portfolio.normalizedUrl,
          refresh: true,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        portfolioId?: string;
        normalizedUrl?: string;
        normalizedHost?: string;
        pagesSucceeded?: number;
        chunksStored?: number;
        error?: string;
      } | null;

      if (!res.ok || !data?.portfolioId) {
        throw new Error(data?.error || `Failed to refresh (${res.status}).`);
      }

      setPortfolio({
        portfolioId: data.portfolioId,
        normalizedUrl: data.normalizedUrl ?? portfolio.normalizedUrl,
        normalizedHost: data.normalizedHost ?? portfolio.normalizedHost,
        chunksStored: data.chunksStored ?? portfolio.chunksStored,
      });
      setRefreshMessage(
        `Refreshed ${data.pagesSucceeded ?? 0} page(s), ${data.chunksStored ?? 0} chunk(s) stored.`
      );
    } catch (err) {
      setRefreshError(
        err instanceof Error ? err.message : "Failed to refresh portfolio."
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleCopyLink() {
    const shareUrl = `${window.location.origin}/bots/${portfolio.portfolioId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {portfolio.normalizedHost}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Chat directly with this indexed portfolio in its owner&apos;s
              first-person voice.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Index another site
            </Link>
            <Link
              href="/docs"
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Docs
            </Link>
          </div>
        </header>

        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
              <div>
                Source:{" "}
                <a
                  href={portfolio.normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-900 underline decoration-zinc-400 underline-offset-2 dark:text-zinc-100"
                >
                  {portfolio.normalizedUrl}
                </a>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Bot ID:{" "}
                  <code className="font-mono text-zinc-800 dark:text-zinc-200">
                    {portfolio.portfolioId}
                  </code>
                </span>
                <span>Chunks indexed: {portfolio.chunksStored}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {copiedLink ? "Copied!" : "Copy bot link"}
              </button>
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void handleRefresh()}
                className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                {isRefreshing ? "Refreshing..." : "Refresh content"}
              </button>
            </div>
          </div>

          {refreshMessage && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
              {refreshMessage}
            </div>
          )}

          {refreshError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              {refreshError}
            </div>
          )}
        </section>

        <PortfolioChatPanel
          portfolioId={portfolio.portfolioId}
          normalizedHost={portfolio.normalizedHost}
          widgetConfig={DEFAULT_WIDGET_CONFIG}
        />

        <PortfolioToolsPanel
          portfolioId={portfolio.portfolioId}
          normalizedHost={portfolio.normalizedHost}
          onChunksUpdated={(totalChunks) =>
            setPortfolio((prev) => ({ ...prev, chunksStored: totalChunks }))
          }
        />
      </main>
    </div>
  );
}
