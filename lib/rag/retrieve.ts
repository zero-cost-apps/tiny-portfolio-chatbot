import { Document } from "@langchain/core/documents";
import {
  BaseRetriever,
  type BaseRetrieverInput,
} from "@langchain/core/retrievers";
import { createEmbeddingsClient } from "@/lib/ai/embeddings";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

interface MatchedChunkRow {
  chunk_text: string;
  source_url: string;
  page_title: string;
  similarity: number;
}

export interface PortfolioRetrieverInput extends BaseRetrieverInput {
  portfolioId: string;
  k?: number;
}

export class PortfolioSupabaseRetriever extends BaseRetriever {
  lc_namespace = ["portfolio", "retrievers", "supabase"];

  private readonly portfolioId: string;
  private readonly k: number;

  constructor(fields: PortfolioRetrieverInput) {
    super(fields);
    this.portfolioId = fields.portfolioId;
    this.k = fields.k ?? 5;
  }

  async _getRelevantDocuments(query: string): Promise<Document[]> {
    const embeddings = createEmbeddingsClient();
    const supabase = getSupabaseAdmin();

    const queryEmbedding = await embeddings.embedQuery(query);
    const { data, error } = await supabase.rpc("match_portfolio_chunks", {
      p_portfolio_id: this.portfolioId,
      p_query_embedding: queryEmbedding,
      p_match_count: this.k,
    });

    if (error) {
      throw new Error(`Supabase vector search failed: ${error.message}`);
    }

    const rows = (data ?? []) as MatchedChunkRow[];
    console.info("[retrieve] Matched portfolio chunks", {
      portfolioId: this.portfolioId,
      matchCount: rows.length,
      topSimilarity: rows[0]?.similarity ?? null,
    });
    return rows.map(
      (row) =>
        new Document({
          pageContent: row.chunk_text,
          metadata: {
            source: row.source_url,
            title: row.page_title,
            similarity: row.similarity,
            portfolioId: this.portfolioId,
          },
        })
    );
  }
}
