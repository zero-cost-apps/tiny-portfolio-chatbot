"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { SITE_URL } from "@/lib/site";
import { DEFAULT_WIDGET_CONFIG } from "@/lib/widget-config";

interface PortfolioToolsPanelProps {
  portfolioId: string;
  normalizedHost: string;
  onChunksUpdated?: (totalChunks: number) => void;
}

const subscribeNoop = () => () => {};

export function PortfolioToolsPanel({
  portfolioId,
  normalizedHost,
  onChunksUpdated,
}: PortfolioToolsPanelProps) {
  const [pageUrlInput, setPageUrlInput] = useState("");
  const [isIndexingPage, setIsIndexingPage] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageMessage, setPageMessage] = useState<string | null>(null);

  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => SITE_URL
  );
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const embedSnippet = `<script>
  window.roBotConfig = {
    botId: "${portfolioId}",
    title: "${DEFAULT_WIDGET_CONFIG.title}",
    greeting: "${DEFAULT_WIDGET_CONFIG.greeting}",
    placeholder: "${DEFAULT_WIDGET_CONFIG.placeholder}",
    accentColor: "${DEFAULT_WIDGET_CONFIG.accentColor}",
    position: "${DEFAULT_WIDGET_CONFIG.position}",
    starterQuestions: ${JSON.stringify(DEFAULT_WIDGET_CONFIG.starterQuestions)}
  };
</script>
<script src="${origin}/widget.js" defer></script>`;

  async function handleIndexPage(e: FormEvent) {
    e.preventDefault();
    const trimmed = pageUrlInput.trim();
    if (!trimmed) {
      setPageError("Please enter a specific page URL from this website.");
      return;
    }

    setIsIndexingPage(true);
    setPageError(null);
    setPageMessage(null);

    try {
      const res = await fetch("/api/ingest/page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portfolioId,
          pageUrl: trimmed,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        pageUrl?: string;
        pageTitle?: string;
        chunksAdded?: number;
        totalChunks?: number;
        error?: string;
      } | null;

      if (!res.ok || !data?.pageUrl) {
        throw new Error(data?.error || `Failed to index page (${res.status}).`);
      }

      setPageUrlInput("");
      setPageMessage(
        `Indexed "${data.pageTitle || data.pageUrl}" (${data.chunksAdded ?? 0} chunk(s), ${data.totalChunks ?? 0} total).`
      );
      if (typeof data.totalChunks === "number") {
        onChunksUpdated?.(data.totalChunks);
      }
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : "Failed to index specific page."
      );
    } finally {
      setIsIndexingPage(false);
    }
  }

  async function handleCopyEmbed() {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="space-y-4">
      {/* Index specific page */}
      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-5 space-y-2.5">
        <div>
          <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Index a specific page on {normalizedHost}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Missed a page during automatic crawling? Add any URL from this same
            domain to index or update it individually.
          </p>
        </div>

        <form onSubmit={handleIndexPage} className="flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="specific-page-url" className="sr-only">
            Specific page URL
          </label>
          <input
            id="specific-page-url"
            type="url"
            required
            placeholder={`https://${normalizedHost}/projects`}
            value={pageUrlInput}
            onChange={(e) => setPageUrlInput(e.target.value)}
            disabled={isIndexingPage}
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          />
          <button
            type="submit"
            disabled={isIndexingPage}
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            {isIndexingPage ? "Indexing page..." : "Index page"}
          </button>
        </form>

        {pageMessage && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
            {pageMessage}
          </div>
        )}

        {pageError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            {pageError}
          </div>
        )}
      </section>

      {/* Embed widget script */}
      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Embed on your website
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Paste this script before{" "}
              <code className="font-mono">&lt;/body&gt;</code> and customize{" "}
              <code className="font-mono">window.roBotConfig</code> directly on
              your page.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/embed/${portfolioId}`}
              target="_blank"
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Preview widget
            </Link>
            <button
              type="button"
              onClick={() => void handleCopyEmbed()}
              className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              {copiedEmbed ? "Copied!" : "Copy embed code"}
            </button>
          </div>
        </div>

        <pre className="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
          {embedSnippet}
        </pre>
      </section>
    </div>
  );
}
