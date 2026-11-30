import { StringOutputParser } from "@langchain/core/output_parsers";
import { NextResponse } from "next/server";
import { createChatModel } from "@/lib/ai/chat-model";
import {
  formatRetrievedContext,
  portfolioChatPrompt,
} from "@/lib/ai/prompts";
import { PortfolioSupabaseRetriever } from "@/lib/rag/retrieve";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ChatSource {
  url: string;
  title: string;
}

function classifyChatErrorStatus(message: string): number {
  const lower = message.toLowerCase();
  if (lower.includes("429") || lower.includes("rate limit")) {
    return 429;
  }
  if (
    lower.includes("missing or placeholder environment variable") ||
    lower.includes("unsupported chat_provider") ||
    lower.includes("unsupported embedding_provider") ||
    lower.includes("could not connect to ollama") ||
    lower.includes("could not connect to cloudflare") ||
    lower.includes("supabase")
  ) {
    return 503;
  }
  if (
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("invalid api key") ||
    lower.includes("invalid token") ||
    lower.includes("unauthorized")
  ) {
    return 502;
  }
  return 500;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const portfolioId =
    typeof body === "object" && body !== null && "portfolioId" in body
      ? (body as { portfolioId?: unknown }).portfolioId
      : undefined;
  const question =
    typeof body === "object" && body !== null && "question" in body
      ? (body as { question?: unknown }).question
      : undefined;

  if (typeof portfolioId !== "string" || !UUID_PATTERN.test(portfolioId.trim())) {
    return NextResponse.json(
      { error: "A valid indexed portfolioId is required." },
      { status: 400 }
    );
  }

  if (typeof question !== "string" || !question.trim()) {
    return NextResponse.json(
      { error: "Please enter a question." },
      { status: 400 }
    );
  }

  const trimmedQuestion = question.trim();
  if (trimmedQuestion.length > 2000) {
    return NextResponse.json(
      { error: "Question is too long (maximum 2000 characters)." },
      { status: 400 }
    );
  }

  const trimmedPortfolioId = portfolioId.trim();
  const startedAt = Date.now();
  console.info("[api/chat] POST request", {
    portfolioId: trimmedPortfolioId,
    questionLength: trimmedQuestion.length,
  });

  try {
    const supabase = getSupabaseAdmin();
    const { data: portfolio, error: portfolioError } = await supabase
      .from("portfolios")
      .select("id, crawl_status")
      .eq("id", trimmedPortfolioId)
      .maybeSingle();

    if (portfolioError) {
      throw new Error(`Supabase lookup failed: ${portfolioError.message}`);
    }

    if (!portfolio) {
      console.warn("[api/chat] Portfolio not found", {
        portfolioId: trimmedPortfolioId,
      });
      return NextResponse.json(
        { error: "Portfolio not found. Please index a portfolio URL first." },
        { status: 404 }
      );
    }

    if (portfolio.crawl_status !== "indexed") {
      console.warn("[api/chat] Portfolio not indexed", {
        portfolioId: trimmedPortfolioId,
        crawlStatus: portfolio.crawl_status,
      });
      return NextResponse.json(
        {
          error: `Portfolio is not ready for chat (status: ${portfolio.crawl_status}).`,
        },
        { status: 400 }
      );
    }

    const retriever = new PortfolioSupabaseRetriever({
      portfolioId: portfolio.id as string,
      k: 5,
    });

    const docs = await retriever.invoke(trimmedQuestion);
    if (docs.length === 0) {
      console.info("[api/chat] No matching chunks", {
        portfolioId: trimmedPortfolioId,
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json({
        answer:
          "I couldn't find any relevant information in my indexed portfolio to answer that.",
        sources: [],
      });
    }

    const { provider, modelName, model } = createChatModel();
    const chain = portfolioChatPrompt.pipe(model).pipe(new StringOutputParser());
    const answer = await chain.invoke({
      context: formatRetrievedContext(docs),
      question: trimmedQuestion,
    });

    const seenUrls = new Set<string>();
    const sources: ChatSource[] = [];
    for (const doc of docs) {
      const url = typeof doc.metadata.source === "string" ? doc.metadata.source : "";
      const title =
        typeof doc.metadata.title === "string" && doc.metadata.title.trim()
          ? doc.metadata.title.trim()
          : url;
      if (url && !seenUrls.has(url)) {
        seenUrls.add(url);
        sources.push({ url, title });
      }
    }

    console.info("[api/chat] Completed", {
      portfolioId: trimmedPortfolioId,
      provider,
      model: modelName,
      retrievedChunks: docs.length,
      sources: sources.length,
      durationMs: Date.now() - startedAt,
    });

    return NextResponse.json({
      answer: answer.trim(),
      sources,
    });
  } catch (err) {
    const rawMessage =
      err instanceof Error ? err.message : "Failed to generate an answer.";
    // Avoid echoing unexpected third-party payloads that might contain request headers
    const safeMessage = rawMessage.slice(0, 400);
    const status = classifyChatErrorStatus(safeMessage);
    console.error("[api/chat] Failed", {
      portfolioId: trimmedPortfolioId,
      status,
      durationMs: Date.now() - startedAt,
      error: safeMessage,
    });
    return NextResponse.json({ error: safeMessage }, { status });
  }
}
