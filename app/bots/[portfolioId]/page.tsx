import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotChatView } from "@/app/bots/[portfolioId]/bot-chat-view";
import { getPortfolioById } from "@/lib/rag/ingest";

export const metadata: Metadata = {
  title: "Portfolio Bot",
  description: "Chat directly with an indexed portfolio website.",
  robots: {
    index: false,
    follow: true,
  },
};

function BotNotReady({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-3">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              Go to Home &amp; Index a Portfolio
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

async function BotPageContent({
  params,
}: {
  params: Promise<{ portfolioId: string }>;
}) {
  const { portfolioId } = await params;

  let portfolio: Awaited<ReturnType<typeof getPortfolioById>> = null;
  let loadError: string | null = null;

  try {
    portfolio = await getPortfolioById(portfolioId);
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Failed to load portfolio details.";
  }

  if (loadError) {
    return (
      <BotNotReady
        title="Unable to load portfolio bot"
        message={loadError}
      />
    );
  }

  if (!portfolio) {
    return (
      <BotNotReady
        title="Portfolio bot not found"
        message="This bot ID does not exist or is invalid. Submit a portfolio URL on the home page to generate a new bot link."
      />
    );
  }

  if (portfolio.crawlStatus !== "indexed" || portfolio.chunksStored === 0) {
    return (
      <BotNotReady
        title="Portfolio bot is not ready"
        message={`This portfolio (${portfolio.normalizedHost}) currently has status "${portfolio.crawlStatus}". Please re-index it from the home page.`}
      />
    );
  }

  return (
    <BotChatView
      initialPortfolio={{
        portfolioId: portfolio.portfolioId,
        normalizedUrl: portfolio.normalizedUrl,
        normalizedHost: portfolio.normalizedHost,
        chunksStored: portfolio.chunksStored,
      }}
    />
  );
}

export default function BotPage({
  params,
}: {
  params: Promise<{ portfolioId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
          <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Loading portfolio chatbot...
            </div>
          </main>
        </div>
      }
    >
      <BotPageContent params={params} />
    </Suspense>
  );
}
