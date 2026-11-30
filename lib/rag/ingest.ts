import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { createEmbeddingsClient } from "@/lib/ai/embeddings";
import { crawlPortfolioSite, type CrawlFailure } from "@/lib/crawler/crawl-site";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const CHUNK_SIZE = 900;
const CHUNK_OVERLAP = 150;
const INSERT_BATCH_SIZE = 50;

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
}

export async function ingestPortfolio(url: string): Promise<IngestSummary> {
  const supabase = getSupabaseAdmin();
  const embeddings = createEmbeddingsClient();

  const crawl = await crawlPortfolioSite(url);
  if (crawl.pages.length === 0) {
    throw new Error(
      "Could not extract any readable text from the submitted portfolio URL."
    );
  }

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
  console.log("upsertError", upsertError)
  if (upsertError || !portfolioRow?.id) {
    throw new Error(
      `Failed to save portfolio record in Supabase: ${upsertError?.message ?? "unknown error"}`
    );
  }

  const portfolioId = portfolioRow.id as string;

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
      throw new Error("No non-empty text chunks were produced from the crawled pages.");
    }

    console.info("[ingest] Split pages into chunks", {
      portfolioId,
      pages: crawl.pages.length,
      chunks: splitDocs.length,
    });

    const vectors = await embeddings.embedDocuments(
      splitDocs.map((doc) => doc.pageContent)
    );

    // Replace previous chunks deterministically when re-ingesting the same URL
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
      normalizedUrl: crawl.normalizedSeedUrl,
      normalizedHost: crawl.normalizedHost,
      pagesDiscovered: crawl.pagesDiscovered,
      pagesCrawled: crawl.pagesCrawled,
      pagesSucceeded: crawl.pages.length,
      chunksStored: rows.length,
      failures: crawl.failures,
    };
  } catch (err) {
    await supabase
      .from("portfolios")
      .update({ crawl_status: "failed" })
      .eq("id", portfolioId);
    throw err;
  }
}
