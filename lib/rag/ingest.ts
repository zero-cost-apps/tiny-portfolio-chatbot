import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { createEmbeddingsClient } from "@/lib/ai/embeddings";
import {
  assertPublicUrl,
  crawlPortfolioSite,
  crawlSinglePage,
  type CrawlFailure,
} from "@/lib/crawler/crawl-site";
import { normalizePageUrl } from "@/lib/crawler/extract-content";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const CHUNK_SIZE = 900;
const CHUNK_OVERLAP = 150;
const INSERT_BATCH_SIZE = 50;
const STALE_INDEXING_MS = 10 * 60 * 1000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface IngestSummary {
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

export interface PageIngestSummary {
  portfolioId: string;
  pageUrl: string;
  pageTitle: string;
  chunksAdded: number;
  totalChunks: number;
}

export interface IngestStatus {
  busy: boolean;
  activeCount: number;
  activeHost: string | null;
}

export interface PortfolioInfo {
  portfolioId: string;
  submittedUrl: string;
  normalizedUrl: string;
  normalizedHost: string;
  crawlStatus: string;
  chunksStored: number;
  createdAt: string;
}

interface PortfolioRow {
  id: string;
  submitted_url: string;
  normalized_url: string;
  normalized_host: string;
  crawl_status: string;
  created_at: string;
}

async function countPortfolioChunks(portfolioId: string): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from("portfolio_chunks")
    .select("id", { count: "exact", head: true })
    .eq("portfolio_id", portfolioId);

  if (error) {
    throw new Error(`Failed to count portfolio chunks: ${error.message}`);
  }
  return count ?? 0;
}

async function findExistingPortfolio(
  normalizedInput: string
): Promise<PortfolioRow | null> {
  const supabase = getSupabaseAdmin();
  const inputHost = new URL(normalizedInput).host.toLowerCase();
  const altHost = inputHost.startsWith("www.")
    ? inputHost.slice(4)
    : `www.${inputHost}`;

  const { data: exactMatch, error: exactError } = await supabase
    .from("portfolios")
    .select(
      "id, submitted_url, normalized_url, normalized_host, crawl_status, created_at"
    )
    .eq("normalized_url", normalizedInput)
    .maybeSingle();

  if (exactError) {
    throw new Error(`Supabase lookup failed: ${exactError.message}`);
  }
  if (exactMatch) {
    return exactMatch as PortfolioRow;
  }

  const { data: hostMatches, error: hostError } = await supabase
    .from("portfolios")
    .select(
      "id, submitted_url, normalized_url, normalized_host, crawl_status, created_at"
    )
    .in("normalized_host", [inputHost, altHost])
    .order("created_at", { ascending: false })
    .limit(5);

  if (hostError) {
    throw new Error(`Supabase host lookup failed: ${hostError.message}`);
  }

  const rows = (hostMatches ?? []) as PortfolioRow[];
  return rows.find((row) => row.crawl_status === "indexed") ?? rows[0] ?? null;
}

export async function getIngestStatus(): Promise<IngestStatus> {
  const supabase = getSupabaseAdmin();
  const cutoffIso = new Date(Date.now() - STALE_INDEXING_MS).toISOString();

  const { data, error } = await supabase
    .from("portfolios")
    .select("normalized_host")
    .eq("crawl_status", "indexing")
    .gte("updated_at", cutoffIso)
    .order("updated_at", { ascending: false })
    .limit(5);

  if (error) {
    throw new Error(`Failed to check ingestion status: ${error.message}`);
  }

  const rows = (data ?? []) as Array<{ normalized_host: string }>;
  return {
    busy: rows.length > 0,
    activeCount: rows.length,
    activeHost: rows[0]?.normalized_host ?? null,
  };
}

export async function getPortfolioById(
  portfolioId: string
): Promise<PortfolioInfo | null> {
  const trimmed = portfolioId.trim();
  if (!UUID_PATTERN.test(trimmed)) {
    return null;
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("portfolios")
    .select(
      "id, submitted_url, normalized_url, normalized_host, crawl_status, created_at"
    )
    .eq("id", trimmed)
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase portfolio lookup failed: ${error.message}`);
  }
  if (!data) {
    return null;
  }

  const row = data as PortfolioRow;
  const chunksStored = await countPortfolioChunks(row.id);

  return {
    portfolioId: row.id,
    submittedUrl: row.submitted_url,
    normalizedUrl: row.normalized_url,
    normalizedHost: row.normalized_host,
    crawlStatus: row.crawl_status,
    chunksStored,
    createdAt: row.created_at,
  };
}

async function splitAndEmbedPages(
  pages: Array<{ sourceUrl: string; canonicalUrl: string; title: string; text: string }>,
  portfolioId: string,
  fallbackUrl: string
) {
  const embeddings = createEmbeddingsClient();
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_SIZE,
    chunkOverlap: CHUNK_OVERLAP,
  });

  const rawDocs = pages.map(
    (page) =>
      new Document({
        pageContent: page.text,
        metadata: {
          source: page.canonicalUrl || page.sourceUrl,
          title: page.title,
          portfolioId,
        },
      })
  );

  const splitDocs = (await splitter.splitDocuments(rawDocs)).filter(
    (doc) => doc.pageContent.trim().length > 0
  );

  if (splitDocs.length === 0) {
    throw new Error(
      "No non-empty text chunks were produced from the crawled pages."
    );
  }

  console.info("[ingest] Split pages into chunks", {
    portfolioId,
    pages: pages.length,
    chunks: splitDocs.length,
  });

  const vectors = await embeddings.embedDocuments(
    splitDocs.map((doc) => doc.pageContent)
  );

  return splitDocs.map((doc, idx) => ({
    portfolio_id: portfolioId,
    source_url: String(doc.metadata.source ?? fallbackUrl),
    page_title: String(doc.metadata.title ?? ""),
    chunk_text: doc.pageContent,
    embedding: vectors[idx],
  }));
}

async function insertChunkRows(
  rows: Array<{
    portfolio_id: string;
    source_url: string;
    page_title: string;
    chunk_text: string;
    embedding: number[];
  }>
) {
  const supabase = getSupabaseAdmin();
  for (let i = 0; i < rows.length; i += INSERT_BATCH_SIZE) {
    const batch = rows.slice(i, i + INSERT_BATCH_SIZE);
    const { error: insertError } = await supabase
      .from("portfolio_chunks")
      .insert(batch);

    if (insertError) {
      throw new Error(
        `Failed to insert chunks into Supabase: ${insertError.message}`
      );
    }
  }
}

export async function ingestPortfolio(
  url: string,
  options: { refresh?: boolean } = {}
): Promise<IngestSummary> {
  const refresh = options.refresh === true;
  const supabase = getSupabaseAdmin();

  const normalizedInput = normalizePageUrl(url.trim());
  if (!normalizedInput) {
    throw new Error("Please enter a valid http:// or https:// portfolio URL.");
  }
  await assertPublicUrl(normalizedInput);

  const existing = await findExistingPortfolio(normalizedInput);
  if (existing && existing.crawl_status === "indexed" && !refresh) {
    const chunksStored = await countPortfolioChunks(existing.id);
    if (chunksStored > 0) {
      console.info("[ingest] Returning existing indexed portfolio", {
        portfolioId: existing.id,
        host: existing.normalized_host,
        chunksStored,
      });
      return {
        portfolioId: existing.id,
        submittedUrl: existing.submitted_url,
        normalizedUrl: existing.normalized_url,
        normalizedHost: existing.normalized_host,
        pagesDiscovered: 0,
        pagesCrawled: 0,
        pagesSucceeded: 0,
        chunksStored,
        failures: [],
        alreadyIndexed: true,
        refreshed: false,
      };
    }
  }

  const status = await getIngestStatus();
  if (status.busy) {
    throw new Error(
      "Another website is currently being indexed. You are in queue — please wait a moment and try again."
    );
  }

  const nowIso = new Date().toISOString();
  let portfolioId: string;

  if (existing) {
    const { data: updatedRow, error: updateError } = await supabase
      .from("portfolios")
      .update({
        submitted_url: url.trim(),
        crawl_status: "indexing",
        updated_at: nowIso,
      })
      .eq("id", existing.id)
      .select("id")
      .single();

    if (updateError || !updatedRow?.id) {
      console.error("[ingest] Failed to update portfolio record", {
        portfolioId: existing.id,
        error: updateError?.message ?? "unknown error",
      });
      throw new Error(
        `Failed to update portfolio record in Supabase: ${updateError?.message ?? "unknown error"}`
      );
    }
    portfolioId = updatedRow.id as string;
  } else {
    const { data: portfolioRow, error: upsertError } = await supabase
      .from("portfolios")
      .upsert(
        {
          submitted_url: url.trim(),
          normalized_url: normalizedInput,
          normalized_host: new URL(normalizedInput).host,
          crawl_status: "indexing",
          updated_at: nowIso,
        },
        { onConflict: "normalized_url" }
      )
      .select("id")
      .single();

    if (upsertError || !portfolioRow?.id) {
      console.error("[ingest] Failed to save portfolio record", {
        error: upsertError?.message ?? "unknown error",
      });
      throw new Error(
        `Failed to save portfolio record in Supabase: ${upsertError?.message ?? "unknown error"}`
      );
    }
    portfolioId = portfolioRow.id as string;
  }

  try {
    const crawl = await crawlPortfolioSite(url);
    if (crawl.pages.length === 0) {
      throw new Error(
        "Could not extract any readable text from the submitted portfolio URL."
      );
    }

    const rows = await splitAndEmbedPages(
      crawl.pages,
      portfolioId,
      crawl.normalizedSeedUrl
    );

    const { error: deleteError } = await supabase
      .from("portfolio_chunks")
      .delete()
      .eq("portfolio_id", portfolioId);

    if (deleteError) {
      throw new Error(
        `Failed to clear existing portfolio chunks: ${deleteError.message}`
      );
    }

    await insertChunkRows(rows);

    console.info("[ingest] Stored chunks in Supabase", {
      portfolioId,
      chunksStored: rows.length,
    });

    const { error: statusError } = await supabase
      .from("portfolios")
      .update({
        normalized_host: crawl.normalizedHost,
        crawl_status: "indexed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", portfolioId);

    if (statusError) {
      throw new Error(
        `Chunks saved, but failed to update portfolio status: ${statusError.message}`
      );
    }

    return {
      portfolioId,
      submittedUrl: crawl.submittedUrl,
      normalizedUrl: existing?.normalized_url ?? crawl.normalizedSeedUrl,
      normalizedHost: crawl.normalizedHost,
      pagesDiscovered: crawl.pagesDiscovered,
      pagesCrawled: crawl.pagesCrawled,
      pagesSucceeded: crawl.pages.length,
      chunksStored: rows.length,
      failures: crawl.failures,
      alreadyIndexed: false,
      refreshed: Boolean(existing && refresh),
    };
  } catch (err) {
    await supabase
      .from("portfolios")
      .update({
        crawl_status: existing?.crawl_status === "indexed" ? "indexed" : "failed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", portfolioId);
    throw err;
  }
}

export async function ingestSinglePage(
  portfolioId: string,
  pageUrl: string
): Promise<PageIngestSummary> {
  const portfolio = await getPortfolioById(portfolioId);
  if (!portfolio) {
    throw new Error("Portfolio not found. Please index a portfolio URL first.");
  }

  const page = await crawlSinglePage(pageUrl, portfolio.normalizedHost);
  const rows = await splitAndEmbedPages([page], portfolio.portfolioId, page.sourceUrl);
  const targetSourceUrl = page.canonicalUrl || page.sourceUrl;

  const supabase = getSupabaseAdmin();
  const urlsToReplace = Array.from(
    new Set([page.sourceUrl, targetSourceUrl].filter(Boolean))
  );

  const { error: deleteError } = await supabase
    .from("portfolio_chunks")
    .delete()
    .eq("portfolio_id", portfolio.portfolioId)
    .in("source_url", urlsToReplace);

  if (deleteError) {
    throw new Error(
      `Failed to replace existing chunks for this page: ${deleteError.message}`
    );
  }

  await insertChunkRows(rows);

  await supabase
    .from("portfolios")
    .update({
      crawl_status: "indexed",
      updated_at: new Date().toISOString(),
    })
    .eq("id", portfolio.portfolioId);

  const totalChunks = await countPortfolioChunks(portfolio.portfolioId);
  console.info("[ingest/page] Indexed specific page", {
    portfolioId: portfolio.portfolioId,
    pageUrl: targetSourceUrl,
    chunksAdded: rows.length,
    totalChunks,
  });

  return {
    portfolioId: portfolio.portfolioId,
    pageUrl: targetSourceUrl,
    pageTitle: page.title,
    chunksAdded: rows.length,
    totalChunks,
  };
}
