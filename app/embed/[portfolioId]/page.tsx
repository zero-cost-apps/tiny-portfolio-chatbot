import type { Metadata } from "next";
import { Suspense } from "react";
import { PortfolioChatPanel } from "@/app/components/portfolio-chat-panel";
import { getPortfolioById } from "@/lib/rag/ingest";
import { parseWidgetSearchParams } from "@/lib/widget-config";

export const metadata: Metadata = {
  title: "Embed Chat Widget",
  description: "Embeddable portfolio AI chatbot.",
  robots: {
    index: false,
    follow: false,
  },
};

function EmbedUnavailable({ message }: { message: string }) {
  return (
    <div className="flex h-screen flex-col justify-between bg-white p-5 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100 font-sans">
      <div className="my-auto rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
        {message}
      </div>
      <div className="text-center text-[11px] text-zinc-400 dark:text-zinc-500">
        Built with{" "}
        <a
          href="https://bots-everywhere.vercel.app/home"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-zinc-600 underline underline-offset-2 hover:text-zinc-900 dark:text-zinc-300"
        >
          bots-everywhere
        </a>
      </div>
    </div>
  );
}

async function EmbedContent({
  params,
  searchParams,
}: {
  params: Promise<{ portfolioId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ portfolioId }, rawSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const widgetConfig = parseWidgetSearchParams(rawSearchParams);

  let portfolio: Awaited<ReturnType<typeof getPortfolioById>> = null;
  let loadError: string | null = null;

  try {
    portfolio = await getPortfolioById(portfolioId);
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : "Unable to load chatbot.";
  }

  if (loadError) {
    return <EmbedUnavailable message={loadError} />;
  }

  if (!portfolio || portfolio.crawlStatus !== "indexed" || portfolio.chunksStored === 0) {
    return (
      <EmbedUnavailable message="This portfolio chatbot is not available or has not finished indexing yet." />
    );
  }

  return (
    <PortfolioChatPanel
      portfolioId={portfolio.portfolioId}
      normalizedHost={portfolio.normalizedHost}
      embedded
      widgetConfig={widgetConfig}
    />
  );
}

export default function EmbedBotPage({
  params,
  searchParams,
}: {
  params: Promise<{ portfolioId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-white text-sm text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
          Loading chatbot...
        </div>
      }
    >
      <EmbedContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
