"use client";

import { useRef, useState, type FormEvent } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  DEFAULT_WIDGET_CONFIG,
  type WidgetConfig,
} from "@/lib/widget-config";

const MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-4 last:mb-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-4 last:mb-0">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  h1: ({ children }) => (
    <h3 className="mb-1.5 text-base font-semibold first:mt-0">{children}</h3>
  ),
  h2: ({ children }) => (
    <h4 className="mb-1.5 text-sm font-semibold first:mt-0">{children}</h4>
  ),
  h3: ({ children }) => (
    <h5 className="mb-1 text-sm font-medium first:mt-0">{children}</h5>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium underline decoration-zinc-400 underline-offset-2 hover:text-zinc-950 dark:hover:text-white"
    >
      {children}
    </a>
  ),
  code: ({ className, children }) => {
    const isBlock = Boolean(className);
    if (isBlock) {
      return (
        <code className="block overflow-x-auto rounded-lg bg-zinc-200/70 p-2.5 font-mono text-xs text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
          {children}
        </code>
      );
    }
    return (
      <code className="rounded bg-zinc-200/80 px-1 py-0.5 font-mono text-[0.85em] dark:bg-zinc-900">
        {children}
      </code>
    );
  },
  pre: ({ children }) => <pre className="my-2 last:mb-0">{children}</pre>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-zinc-300 pl-3 text-zinc-700 dark:border-zinc-600 dark:text-zinc-300">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-zinc-300 px-2 py-1 font-semibold dark:border-zinc-600">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-zinc-200 px-2 py-1 dark:border-zinc-700">
      {children}
    </td>
  ),
};

interface ChatSource {
  url: string;
  title: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: ChatSource[];
}

export interface PortfolioChatPanelProps {
  portfolioId: string | null;
  normalizedHost?: string;
  embedded?: boolean;
  widgetConfig?: WidgetConfig;
}

function parseSseBlock(block: string): { event: string; data: string } | null {
  const lines = block.split(/\r?\n/);
  let event = "message";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return null;
  return { event, data: dataLines.join("\n") };
}

export function PortfolioChatPanel({
  portfolioId,
  normalizedHost,
  embedded = false,
  widgetConfig,
}: PortfolioChatPanelProps) {
  const [questionInput, setQuestionInput] = useState("");
  const [isChatting, setIsChatting] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const messageSeqRef = useRef(0);

  const starterQuestions =
    widgetConfig?.starterQuestions && widgetConfig.starterQuestions.length > 0
      ? widgetConfig.starterQuestions
      : DEFAULT_WIDGET_CONFIG.starterQuestions;
  const headerTitle =
    widgetConfig?.title ||
    (embedded ? DEFAULT_WIDGET_CONFIG.title : "Chat");
  const greetingText = widgetConfig?.greeting || DEFAULT_WIDGET_CONFIG.greeting;
  const inputPlaceholder =
    widgetConfig?.placeholder || DEFAULT_WIDGET_CONFIG.placeholder;
  const accentColor =
    widgetConfig?.accentColor || (widgetConfig ? DEFAULT_WIDGET_CONFIG.accentColor : undefined);
  const accentStyle = accentColor ? { backgroundColor: accentColor } : undefined;

  function nextMessageId(role: "user" | "assistant"): string {
    messageSeqRef.current += 1;
    return `${messageSeqRef.current}-${role}`;
  }

  async function sendQuestion(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || !portfolioId) return;

    const userMsg: ChatMessage = {
      id: nextMessageId("user"),
      role: "user",
      content: trimmed,
    };
    const assistantId = nextMessageId("assistant");

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "", sources: [] },
    ]);
    setQuestionInput("");
    setChatError(null);
    setIsChatting(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portfolioId,
          question: trimmed,
        }),
      });

      const contentType = res.headers.get("content-type") ?? "";
      if (!res.ok || !contentType.includes("text/event-stream")) {
        const errPayload = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          errPayload?.error || `Chat request failed (${res.status}).`
        );
      }

      if (!res.body) {
        throw new Error("Streaming response body was empty.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          const rawBlock = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const parsed = parseSseBlock(rawBlock);
          if (parsed) {
            const payload = JSON.parse(parsed.data) as {
              sources?: ChatSource[];
              token?: string;
              answer?: string;
              error?: string;
            };

            if (parsed.event === "sources" && Array.isArray(payload.sources)) {
              const incomingSources = payload.sources;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, sources: incomingSources } : m
                )
              );
            } else if (parsed.event === "token" && typeof payload.token === "string") {
              const token = payload.token;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + token }
                    : m
                )
              );
            } else if (parsed.event === "done" && typeof payload.answer === "string") {
              const finalAnswer = payload.answer;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId && !m.content
                    ? { ...m, content: finalAnswer }
                    : m
                )
              );
            } else if (parsed.event === "error") {
              throw new Error(payload.error || "Streaming response failed.");
            }
          }
          boundary = buffer.indexOf("\n\n");
        }
      }
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => !(m.id === assistantId && !m.content))
      );
      setChatError(
        err instanceof Error ? err.message : "Failed to get a response."
      );
    } finally {
      setIsChatting(false);
    }
  }

  function handleChatSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(questionInput);
  }

  return (
    <section
      className={
        embedded
          ? "flex h-screen flex-col bg-white p-4 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
          : "flex flex-col rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6"
      }
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
        <div className="flex items-center gap-2 min-w-0">
          {widgetConfig?.avatarUrl && failedAvatarUrl !== widgetConfig.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={widgetConfig.avatarUrl}
              alt={headerTitle}
              onError={() => setFailedAvatarUrl(widgetConfig.avatarUrl ?? null)}
              className="h-7 w-7 shrink-0 rounded-full object-cover border border-zinc-200 dark:border-zinc-700"
            />
          ) : (
            accentColor && (
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={accentStyle}
                aria-hidden="true"
              />
            )
          )}
          <h2 className="truncate text-base font-medium">{headerTitle}</h2>
        </div>
        {portfolioId && normalizedHost ? (
          <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            {embedded ? normalizedHost : `Active: ${normalizedHost}`}
          </span>
        ) : (
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            No portfolio indexed
          </span>
        )}
      </div>

      {!portfolioId ? (
        <div className="rounded-lg border border-dashed border-zinc-200 px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          No portfolio has been indexed yet. Enter a public portfolio URL above
          and click <strong>Build chatbot</strong> to start asking questions.
        </div>
      ) : (
        <>
          <div
            className={
              embedded
                ? "flex flex-1 flex-col gap-3 overflow-y-auto pr-1"
                : "flex min-h-[240px] max-h-[460px] flex-col gap-4 overflow-y-auto pr-1"
            }
          >
            {messages.length === 0 ? (
              <div className="space-y-3 py-3">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {greetingText}
                </p>
                <div className="flex flex-wrap gap-2">
                  {starterQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isChatting}
                      onClick={() => void sendQuestion(q)}
                      className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${msg.role === "user" ? "items-end" : "items-start"
                    }`}
                >
                  <div
                    style={msg.role === "user" ? accentStyle : undefined}
                    className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${msg.role === "user"
                      ? "whitespace-pre-wrap bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                      }`}
                  >
                    {msg.role === "assistant" ? (
                      msg.content ? (
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={MARKDOWN_COMPONENTS}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      ) : isChatting ? (
                        "Thinking..."
                      ) : (
                        ""
                      )
                    ) : (
                      msg.content
                    )}
                  </div>
                  {/* {msg.role === "assistant" &&
                    msg.sources &&
                    msg.sources.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs text-zinc-500 dark:text-zinc-400">
                        <span>Sources:</span>
                        {msg.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="max-w-[240px] truncate rounded bg-zinc-100 px-2 py-0.5 text-zinc-700 underline decoration-zinc-400 underline-offset-2 hover:text-zinc-950 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white"
                            title={src.url}
                          >
                            {src.title || src.url}
                          </a>
                        ))}
                      </div>
                    )} */}
                </div>
              ))
            )}
          </div>

          {chatError && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              {chatError}
            </div>
          )}

          <form
            onSubmit={handleChatSubmit}
            className="mt-3 flex flex-col gap-2 border-t border-zinc-100 pt-3 sm:flex-row dark:border-zinc-800"
          >
            <label htmlFor="chat-question" className="sr-only">
              Ask a question about this portfolio
            </label>
            <input
              id="chat-question"
              type="text"
              placeholder={inputPlaceholder}
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              disabled={isChatting}
              className="flex-1 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
            <button
              type="submit"
              disabled={isChatting || !questionInput.trim()}
              style={accentStyle}
              className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
            >
              Send
            </button>
          </form>
        </>
      )}

      <div className="mt-2.5 flex items-center justify-center border-t border-zinc-100 pt-2 text-[11px] text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
        <span>
          Built with{" "}
          <a
            href="https://bots-everywhere.vercel.app/home"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-zinc-600 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
          >
            bots-everywhere
          </a>
        </span>
      </div>
    </section>
  );
}
