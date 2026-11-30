import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { createEmbeddingsClient } from "@/lib/ai/embeddings";
import {
  assertPublicUrl,
  crawlPortfolioSite,
  type CrawlFailure,
} from "@/lib/crawler/crawl-site";
import { normalizePageUrl } from "@/lib/crawler/extract-content";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const CHUNK_SIZE = 900;
const CHUNK_OVERLAP = 150;
const INSERT_BATCH_SIZE = 50;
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

export async function ingestPortfolio(
  url: string,
  options: { refresh?: boolean } = {}
): Promise<IngestSummary> {
  const refresh = options.refresh === true;
  const supabase = getSupabaseAdmin();
  const embeddings = createEmbeddingsClient();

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

  const crawl = await crawlPortfolioSite(url);
  if (crawl.pages.length === 0) {
    throw new Error(
      "Could not extract any readable text from the submitted portfolio URL."
    );
  }

  let portfolioId: string;
  if (existing) {
    const { data: updatedRow, error: updateError } = await supabase
      .from("portfolios")
      .update({
        submitted_url: crawl.submittedUrl,
        normalized_host: crawl.normalizedHost,
        crawl_status: "indexing",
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
          submitted_url: crawl.submittedUrl,
          normalized_url: crawl.normalizedSeedUrl,
          normalized_host: crawl.normalizedHost,
          crawl_status: "indexing",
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
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: CHUNK_SIZE,
      chunkOverlap: CHUNK_OVERLAP,
    });

    const rawDocs = crawl.pages.map(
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
      pages: crawl.pages.length,
      chunks: splitDocs.length,
    });

    const vectors = await embeddings.embedDocuments(
      splitDocs.map((doc) => doc.pageContent)
    );

    // Replace previous chunks deterministically when indexing/refreshing
    const { error: deleteError } = await supabase
      .from("portfolio_chunks")
      .delete()
      .eq("portfolio_id", portfolioId);

    if (deleteError) {
      throw new Error(
        `Failed to clear existing portfolio chunks: ${deleteError.message}`
      );
    }

    const rows = splitDocs.map((doc, idx) => ({
      portfolio_id: portfolioId,
      source_url: String(doc.metadata.source ?? crawl.normalizedSeedUrl),
      page_title: String(doc.metadata.title ?? ""),
      chunk_text: doc.pageContent,
      embedding: vectors[idx],
    }));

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

    console.info("[ingest] Stored chunks in Supabase", {
      portfolioId,
      chunksStored: rows.length,
    });

    const { error: statusError } = await supabase
      .from("portfolios")
      .update({ crawl_status: "indexed" })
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
      .update({ crawl_status: "failed" })
      .eq("id", portfolioId);
    throw err;
  }
}
