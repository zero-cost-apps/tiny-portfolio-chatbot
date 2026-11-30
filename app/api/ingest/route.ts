import { NextResponse } from "next/server";
import { ingestPortfolio } from "@/lib/rag/ingest";

function classifyErrorStatus(message: string): number {
  const lower = message.toLowerCase();
  if (lower.includes("currently being indexed") || lower.includes("in queue")) {
    return 409;
  }
  if (lower.includes("429") || lower.includes("rate limit")) {
    return 429;
  }
  if (
    lower.includes("missing or placeholder environment variable") ||
    lower.includes("unsupported embedding_provider") ||
    lower.includes("could not connect to ollama") ||
    lower.includes("could not connect to cloudflare") ||
    lower.includes("supabase")
  ) {
    return 503;
  }
  if (
    lower.includes("(401)") ||
    lower.includes("(403)") ||
    lower.includes("unauthorized")
  ) {
    return 502;
  }
  if (
    lower.includes("invalid url") ||
    lower.includes("only http") ||
    lower.includes("not allowed") ||
    lower.includes("did not return html") ||
    lower.includes("unsupported content type") ||
    lower.includes("robots.txt") ||
    lower.includes("could not resolve") ||
    lower.includes("returned http") ||
    lower.includes("no readable text") ||
    lower.includes("no non-empty")
  ) {
    return 400;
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

  const rawUrl =
    typeof body === "object" && body !== null && "url" in body
      ? (body as { url?: unknown }).url
      : undefined;
  const refresh =
    typeof body === "object" && body !== null && "refresh" in body
      ? (body as { refresh?: unknown }).refresh === true
      : false;

  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return NextResponse.json(
      { error: "Please provide a portfolio URL." },
      { status: 400 }
    );
  }

  if (rawUrl.trim().length > 2048) {
    return NextResponse.json(
      { error: "URL is too long (maximum 2048 characters)." },
      { status: 400 }
    );
  }

  const targetUrl = rawUrl.trim();
  const startedAt = Date.now();
  console.info("[api/ingest] POST request", { url: targetUrl, refresh });

  try {
    const summary = await ingestPortfolio(targetUrl, { refresh });
    console.info("[api/ingest] Completed", {
      portfolioId: summary.portfolioId,
      host: summary.normalizedHost,
      alreadyIndexed: summary.alreadyIndexed,
      refreshed: summary.refreshed,
      pagesSucceeded: summary.pagesSucceeded,
      chunksStored: summary.chunksStored,
      failures: summary.failures.length,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(summary, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to ingest portfolio website.";
    const status = classifyErrorStatus(message);
    console.error("[api/ingest] Failed", {
      url: targetUrl,
      status,
      durationMs: Date.now() - startedAt,
      error: message,
    });
    return NextResponse.json({ error: message }, { status });
  }
}
