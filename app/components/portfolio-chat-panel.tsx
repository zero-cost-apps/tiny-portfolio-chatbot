"use client";

import { useRef, useState, type FormEvent } from "react";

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

const EXAMPLE_QUESTIONS = [
  "What projects have you worked on?",
  "Which technologies do you use?",
  "Tell me about your experience.",
];

export interface PortfolioChatPanelProps {
  portfolioId: string | null;
  normalizedHost?: string;
}

export function PortfolioChatPanel({
  portfolioId,
  normalizedHost,
}: PortfolioChatPanelProps) {
  const [questionInput, setQuestionInput] = useState("");
  const [isChatting, setIsChatting] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messageSeqRef = useRef(0);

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

    setMessages((prev) => [...prev, userMsg]);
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

      const data = (await res.json().catch(() => null)) as
        | { answer?: string; sources?: ChatSource[]; error?: string }
        | null;

      if (!res.ok || !data?.answer) {
        throw new Error(data?.error || `Chat request failed (${res.status}).`);
      }

      const assistantMsg: ChatMessage = {
        id: nextMessageId("assistant"),
        role: "assistant",
        content: data.answer,
        sources: data.sources ?? [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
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
    <section className="flex flex-col rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
        <h2 className="text-base font-medium">Chat</h2>
        {portfolioId && normalizedHost ? (
          <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            Active: {normalizedHost}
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
          <div className="flex min-h-[240px] max-h-[460px] flex-col gap-4 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="space-y-3 py-4">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Portfolio ready. Ask a question or try one of these:
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isChatting}
                      onClick={() => void sendQuestion(q)}
                      className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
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
                  className={`flex flex-col gap-1.5 ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.role === "assistant" &&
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
                            className="max-w-[260px] truncate rounded bg-zinc-100 px-2 py-0.5 text-zinc-700 underline decoration-zinc-400 underline-offset-2 hover:text-zinc-950 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-white"
                            title={src.url}
                          >
                            {src.title || src.url}
                          </a>
                        ))}
                      </div>
                    )}
                </div>
              ))
            )}

            {isChatting && (
              <div className="self-start rounded-xl bg-zinc-100 px-4 py-2.5 text-sm text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                Thinking...
              </div>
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
            className="mt-4 flex flex-col gap-2.5 border-t border-zinc-100 pt-4 sm:flex-row dark:border-zinc-800"
          >
            <label htmlFor="chat-question" className="sr-only">
              Ask a question about this portfolio
            </label>
            <input
              id="chat-question"
              type="text"
              placeholder="Ask about projects, skills, or experience..."
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              disabled={isChatting}
              className="flex-1 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
            <button
              type="submit"
              disabled={isChatting || !questionInput.trim()}
              className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              Send
            </button>
          </form>
        </>
      )}
    </section>
  );
}
