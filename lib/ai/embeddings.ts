import { Embeddings, type EmbeddingsParams } from "@langchain/core/embeddings";
import { getOllamaConfig } from "@/lib/config";

export const EXPECTED_EMBEDDING_DIMENSION = 768;
const EMBED_BATCH_SIZE = 16;
const EMBED_TIMEOUT_MS = 30_000;

interface OllamaEmbedResponse {
  embeddings?: unknown;
  error?: string;
}

/**
 * LangChain-compatible embedding client backed by a local Ollama server.
 * Note: Local Ollama URLs (e.g. http://localhost:11434) are only reachable in
 * local/self-hosted environments, not from cloud serverless functions like Vercel.
 */
export class OllamaEmbeddingsClient extends Embeddings {
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(params: EmbeddingsParams = {}) {
    super(params);
    const cfg = getOllamaConfig();
    this.baseUrl = cfg.baseUrl;
    this.model = cfg.embedModel;
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    const startedAt = Date.now();
    const totalBatches = Math.ceil(texts.length / EMBED_BATCH_SIZE);
    const allEmbeddings: number[][] = [];
    for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
      const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
      const batchVectors = await this.requestEmbeddings(batch);
      allEmbeddings.push(...batchVectors);
    }
    console.info("[embeddings] Embedded document chunks", {
      model: this.model,
      count: texts.length,
      batches: totalBatches,
      dimension: EXPECTED_EMBEDDING_DIMENSION,
      durationMs: Date.now() - startedAt,
    });
    return allEmbeddings;
  }

  async embedQuery(text: string): Promise<number[]> {
    const vectors = await this.requestEmbeddings([text]);
    if (vectors.length !== 1) {
      throw new Error("Ollama returned an unexpected number of query embeddings.");
    }
    return vectors[0];
  }

  private async requestEmbeddings(inputs: string[]): Promise<number[][]> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/embed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
        body: JSON.stringify({
          model: this.model,
          input: inputs,
        }),
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Could not connect to Ollama at ${this.baseUrl} (${detail}). Ensure Ollama is running locally with model "${this.model}".`
      );
    }

    const payload = (await response.json().catch(() => null)) as OllamaEmbedResponse | null;
    if (!response.ok) {
      throw new Error(
        `Ollama embedding request failed (${response.status}): ${payload?.error ?? response.statusText}`
      );
    }

    if (!payload || !Array.isArray(payload.embeddings)) {
      throw new Error("Ollama embedding response is missing the 'embeddings' array.");
    }

    if (payload.embeddings.length !== inputs.length) {
      throw new Error(
        `Ollama returned ${payload.embeddings.length} embeddings for ${inputs.length} input(s).`
      );
    }

    const validated: number[][] = [];
    for (const vec of payload.embeddings) {
      if (
        !Array.isArray(vec) ||
        vec.length !== EXPECTED_EMBEDDING_DIMENSION ||
        vec.some((n) => typeof n !== "number" || !Number.isFinite(n))
      ) {
        const actualDim = Array.isArray(vec) ? vec.length : "non-array";
        throw new Error(
          `Embedding dimension mismatch: expected ${EXPECTED_EMBEDDING_DIMENSION} for model "${this.model}", received ${actualDim}.`
        );
      }
      validated.push(vec);
    }

    return validated;
  }
}

export function createEmbeddingsClient(): OllamaEmbeddingsClient {
  return new OllamaEmbeddingsClient();
}
