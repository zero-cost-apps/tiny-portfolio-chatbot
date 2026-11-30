"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { SITE_URL } from "@/lib/site";
import {
  DEFAULT_WIDGET_CONFIG,
  sanitizeHexColor,
  sanitizeImageUrl,
} from "@/lib/widget-config";

interface CustomizerConfig {
  botId: string;
  title: string;
  greeting: string;
  placeholder: string;
  accentColor: string;
  avatarUrl: string;
  position: "bottom-right" | "bottom-left";
  starterQuestions: string[];
}

interface PreviewMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sourceTitle?: string;
}

export const DEFAULT_CONFIG: CustomizerConfig = {
  botId: "<YOUR_BOT_ID>",
  title: DEFAULT_WIDGET_CONFIG.title,
  greeting: DEFAULT_WIDGET_CONFIG.greeting,
  placeholder: DEFAULT_WIDGET_CONFIG.placeholder,
  accentColor: DEFAULT_WIDGET_CONFIG.accentColor,
  avatarUrl: DEFAULT_WIDGET_CONFIG.avatarUrl,
  position: DEFAULT_WIDGET_CONFIG.position,
  starterQuestions: [...DEFAULT_WIDGET_CONFIG.starterQuestions],
};

const subscribeNoop = () => () => { };

export function ThemeCustomizer() {
  const [config, setConfig] = useState<CustomizerConfig>(DEFAULT_CONFIG);
  const [copiedScript, setCopiedScript] = useState(false);

  // Local-only preview state (zero API calls)
  const [isOpen, setIsOpen] = useState(true);
  const [showPopupBubble, setShowPopupBubble] = useState(true);
  const [isPopupTimerPending, setIsPopupTimerPending] = useState(false);
  const [previewInput, setPreviewInput] = useState("");
  const [previewMessages, setPreviewMessages] = useState<PreviewMessage[]>([]);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const seqRef = useRef(0);
  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    };
  }, []);

  function playPreviewChime() {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [880, 1174.66].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.09 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.2);
      });
      setTimeout(() => {
        void ctx.close().catch(() => undefined);
      }, 450);
    } catch {
      // AudioContext unavailable
    }
  }

  function triggerDelayedPopupPreview() {
    if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    setIsOpen(false);
    setShowPopupBubble(false);
    setIsPopupTimerPending(true);
    popupTimerRef.current = setTimeout(() => {
      setIsPopupTimerPending(false);
      setShowPopupBubble(true);
      playPreviewChime();
    }, 3000);
  }

  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => SITE_URL
  );

  const safeAccent = sanitizeHexColor(config.accentColor) ?? "#18181b";
  const safeAvatarUrl = sanitizeImageUrl(config.avatarUrl);
  const showAvatar = Boolean(safeAvatarUrl && failedAvatarUrl !== safeAvatarUrl);
  const popupLabel =
    config.greeting.trim() || DEFAULT_WIDGET_CONFIG.greeting;

  const generatedConfigObject = {
    botId: config.botId.trim() || "<YOUR_BOT_ID>",
    title: config.title,
    greeting: config.greeting,
    placeholder: config.placeholder,
    accentColor: safeAccent,
    ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
    position: config.position,
    starterQuestions: config.starterQuestions.filter((q) => q.trim().length > 0),
  };

  const fullEmbedSnippet = `<script>
  window.roBotConfig = ${JSON.stringify(generatedConfigObject, null, 2).replace(/\n/g, "\n  ")};
</script>
<script src="${origin}/widget.js" defer></script>`;

  function nextId(role: "user" | "assistant"): string {
    seqRef.current += 1;
    return `${seqRef.current}-${role}`;
  }

  function updateField<K extends keyof CustomizerConfig>(
    key: K,
    value: CustomizerConfig[K]
  ) {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  function updateQuestion(index: number, value: string) {
    setConfig((prev) => {
      const next = [...prev.starterQuestions];
      next[index] = value;
      return { ...prev, starterQuestions: next };
    });
  }

  function addQuestion() {
    if (config.starterQuestions.length >= 4) return;
    setConfig((prev) => ({
      ...prev,
      starterQuestions: [...prev.starterQuestions, "How can I contact you?"],
    }));
  }

  function removeQuestion(index: number) {
    setConfig((prev) => ({
      ...prev,
      starterQuestions: prev.starterQuestions.filter((_, idx) => idx !== index),
    }));
  }

  function sendPreviewMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setPreviewMessages((prev) => [
      ...prev,
      { id: nextId("user"), role: "user", content: trimmed },
      {
        id: nextId("assistant"),
        role: "assistant",
        content:
          "This is a live style preview! On your real site, I'll answer in first person using your indexed portfolio pages.",
        sourceTitle: "portfolio.example.com/projects",
      },
    ]);
    setPreviewInput("");
  }

  function handlePreviewSubmit(e: FormEvent) {
    e.preventDefault();
    sendPreviewMessage(previewInput);
  }

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(fullEmbedSnippet);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:py-10">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Customise Bot Theme
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {/* Edit your <code className="font-mono">window.roBotConfig</code>{" "}
              values on the left and preview the generic chatbot widget on the
              right. No API calls are made here. */}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Back to Home
            </Link>
            <Link
              href="/docs"
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Docs
            </Link>
          </div>
        </header>

        {/* Split screen: Left = Editable JSON-like config, Right = Live Widget Preview */}
        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          {/* Left half: Editable JSON-like view */}
          <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-5 sm:py-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-medium">
                  Edit Config (<code className="font-mono text-sm">roBotConfig</code>)
                  {/* Edit any text, color, position,<br /> or starter question inline. */}


                </h2>
                {/* <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Edit any text, color, position, or starter question inline.
                </p> */}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfig(DEFAULT_CONFIG);
                    setPreviewMessages([]);
                  }}
                  className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyScript()}
                  className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                >
                  {copiedScript ? "Copied!" : "Copy embed script"}
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-950 p-3 font-mono text-xs text-zinc-200 dark:border-zinc-800 space-y-2.5 overflow-x-auto">
              <div className="text-zinc-400">
                <span className="text-sky-400">window</span>.roBotConfig = {"{"}
              </div>

              {/* botId */}
              <div className="flex flex-wrap items-center gap-2 pl-4">
                <label htmlFor="cfg-botId" className="text-emerald-400 shrink-0">
                  &quot;botId&quot;:
                </label>
                <input
                  id="cfg-botId"
                  type="text"
                  value={config.botId}
                  onChange={(e) => updateField("botId", e.target.value)}
                  className="min-w-[200px] flex-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-amber-200 focus:border-zinc-400 focus:outline-none"
                />
                <span className="text-zinc-500">,</span>
              </div>

              {/* title */}
              <div className="flex flex-wrap items-center gap-2 pl-4">
                <label htmlFor="cfg-title" className="text-emerald-400 shrink-0">
                  &quot;title&quot;:
                </label>
                <input
                  id="cfg-title"
                  type="text"
                  value={config.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  className="min-w-[200px] flex-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-amber-200 focus:border-zinc-400 focus:outline-none"
                />
                <span className="text-zinc-500">,</span>
              </div>

              {/* greeting */}
              <div className="flex flex-wrap items-center gap-2 pl-4">
                <label htmlFor="cfg-greeting" className="text-emerald-400 shrink-0">
                  &quot;greeting&quot;:
                </label>
                <input
                  id="cfg-greeting"
                  type="text"
                  value={config.greeting}
                  onChange={(e) => updateField("greeting", e.target.value)}
                  className="min-w-[200px] flex-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-amber-200 focus:border-zinc-400 focus:outline-none"
                />
                <span className="text-zinc-500">,</span>
              </div>

              {/* placeholder */}
              <div className="flex flex-wrap items-center gap-2 pl-4">
                <label htmlFor="cfg-placeholder" className="text-emerald-400 shrink-0">
                  &quot;placeholder&quot;:
                </label>
                <input
                  id="cfg-placeholder"
                  type="text"
                  value={config.placeholder}
                  onChange={(e) => updateField("placeholder", e.target.value)}
                  className="min-w-[200px] flex-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-amber-200 focus:border-zinc-400 focus:outline-none"
                />
                <span className="text-zinc-500">,</span>
              </div>

              {/* accentColor */}
              <div className="flex flex-wrap items-center gap-2 pl-4">
                <label htmlFor="cfg-accent" className="text-emerald-400 shrink-0">
                  &quot;accentColor&quot;:
                </label>
                <input
                  aria-label="Accent color picker"
                  type="color"
                  value={safeAccent}
                  onChange={(e) => updateField("accentColor", e.target.value)}
                  className="h-7 w-9 cursor-pointer rounded border border-zinc-700 bg-zinc-900 p-0.5"
                />
                <input
                  id="cfg-accent"
                  type="text"
                  value={config.accentColor}
                  onChange={(e) => updateField("accentColor", e.target.value)}
                  placeholder="#18181b"
                  className="w-28 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-amber-200 focus:border-zinc-400 focus:outline-none"
                />
                <span className="text-zinc-500">,</span>
              </div>

              {/* avatarUrl */}
              <div className="flex flex-wrap items-center gap-2 pl-4">
                <label htmlFor="cfg-avatar" className="text-emerald-400 shrink-0">
                  &quot;avatarUrl&quot;:
                </label>
                {showAvatar && safeAvatarUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={safeAvatarUrl}
                    alt="Avatar thumbnail"
                    onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                    className="h-6 w-6 shrink-0 rounded-full object-cover border border-zinc-700"
                  />
                )}
                <input
                  id="cfg-avatar"
                  type="url"
                  value={config.avatarUrl}
                  onChange={(e) => {
                    setFailedAvatarUrl(null);
                    updateField("avatarUrl", e.target.value);
                  }}
                  placeholder="https://example.com/avatar.png"
                  className="min-w-[200px] flex-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-amber-200 focus:border-zinc-400 focus:outline-none"
                />
                <span className="text-zinc-500">,</span>
              </div>

              {/* position */}
              <div className="flex flex-wrap items-center gap-2 pl-4">
                <label htmlFor="cfg-position" className="text-emerald-400 shrink-0">
                  &quot;position&quot;:
                </label>
                <select
                  id="cfg-position"
                  value={config.position}
                  onChange={(e) =>
                    updateField(
                      "position",
                      e.target.value === "bottom-left"
                        ? "bottom-left"
                        : "bottom-right"
                    )
                  }
                  className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-amber-200 focus:border-zinc-400 focus:outline-none"
                >
                  <option value="bottom-right">&quot;bottom-right&quot;</option>
                  <option value="bottom-left">&quot;bottom-left&quot;</option>
                </select>
                <span className="text-zinc-500">,</span>
              </div>

              {/* starterQuestions */}
              <div className="space-y-2 pl-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-emerald-400">
                    &quot;starterQuestions&quot;:{" "}
                    <span className="text-zinc-400">[</span>
                  </span>
                  {config.starterQuestions.length < 4 && (
                    <button
                      type="button"
                      onClick={addQuestion}
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-200 hover:bg-zinc-800"
                    >
                      + Add question
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 pl-4">
                  {config.starterQuestions.map((question, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        aria-label={`Starter question ${idx + 1}`}
                        type="text"
                        value={question}
                        onChange={(e) => updateQuestion(idx, e.target.value)}
                        className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-amber-200 focus:border-zinc-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeQuestion(idx)}
                        aria-label={`Remove starter question ${idx + 1}`}
                        className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-400 hover:text-red-300"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>

                <div className="text-zinc-400">]</div>
              </div>

              <div className="text-zinc-400">{"};"}</div>
            </div>

            {/* <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Script tag included when copying:{" "}
              <code className="font-mono text-zinc-700 dark:text-zinc-300">
                &lt;script src=&quot;{origin}/widget.js&quot; defer&gt;&lt;/script&gt;
              </code>
            </div> */}
            <div className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
              <svg
                viewBox="0 0 24 24"
                className="mt-0.5 h-4 w-4 shrink-0 fill-none stroke-current stroke-2 text-zinc-500 dark:text-zinc-400"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-7" />
                <path d="M12 8h.01" />
              </svg>
              <span>
                We don&apos;t store this configuration in our database. Copy the
                embed script above and paste it directly into your website HTML.
              </span>
            </div>
          </section>

          {/* Right half: Live generic chatbot preview */}
          <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-0 space-y-3">
            {/* <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-medium">Live Widget Preview</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Simulated website view ({config.position}) — click prompts or
                  toggle the launcher.
                </p>
              </div>
              {previewMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPreviewMessages([])}
                  className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Clear chat
                </button>
              )}
            </div> */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-2 pb-0">
              <h2 className="text-base font-medium">Live Widget Preview</h2>
              {/* <button
                type="button"
                onClick={triggerDelayedPopupPreview}
                disabled={isPopupTimerPending}
                className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {isPopupTimerPending ? "Popping up in 3s..." : "Test 3s popup + sound"}
              </button> */}
            </div>

            <div className="relative flex min-h-[600px] flex-col justify-end rounded-xl border border-dashed border-zinc-300 bg-zinc-100/80 p-4  dark:border-zinc-700 dark:bg-zinc-950">
              {/* Mock website backdrop */}
              <div className="pointer-events-none absolute inset-4 flex flex-col gap-3 opacity-35">
                <div className="h-4 w-32 rounded bg-zinc-300 dark:bg-zinc-800" />
                <div className="h-3 w-56 rounded bg-zinc-300 dark:bg-zinc-800" />
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="h-20 rounded-lg bg-zinc-200 dark:bg-zinc-900" />
                  <div className="h-20 rounded-lg bg-zinc-200 dark:bg-zinc-900" />
                </div>
              </div>

              <div
                className={`relative z-10 flex flex-col gap-3 ${config.position === "bottom-left"
                  ? "items-start"
                  : "items-end"
                  }`}
              >
                {isOpen && (
                  <div className="flex h-[470px] w-full max-w-[360px] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
                    {/* Widget header */}
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                      <div className="flex min-w-0 items-center gap-2">
                        {showAvatar && safeAvatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={safeAvatarUrl}
                            alt="Bot avatar"
                            onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                            className="h-7 w-7 shrink-0 rounded-full object-cover border border-zinc-200 dark:border-zinc-700"
                          />
                        ) : (
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: safeAccent }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {config.title.trim() || "Portfolio Chat"}
                        </span>
                      </div>
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        portfolio.example.com
                      </span>
                    </div>

                    {/* Messages / greeting */}
                    <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
                      {previewMessages.length === 0 ? (
                        <div className="space-y-3 py-2">
                          <p className="text-sm text-zinc-600 dark:text-zinc-400">
                            {config.greeting.trim() ||
                              "Ask me anything about my portfolio."}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {config.starterQuestions
                              .filter((q) => q.trim().length > 0)
                              .map((q, idx) => (
                                <button
                                  key={`${q}-${idx}`}
                                  type="button"
                                  onClick={() => sendPreviewMessage(q)}
                                  className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-left text-xs text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                                >
                                  {q}
                                </button>
                              ))}
                          </div>
                        </div>
                      ) : (
                        previewMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`flex flex-col gap-1 ${msg.role === "user" ? "items-end" : "items-start"
                              }`}
                          >
                            <div
                              style={
                                msg.role === "user"
                                  ? { backgroundColor: safeAccent }
                                  : undefined
                              }
                              className={`max-w-[85%] rounded-xl px-3.5 py-2 text-xs leading-relaxed ${msg.role === "user"
                                ? "text-white"
                                : "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                                }`}
                            >
                              {msg.content}
                            </div>
                            {msg.sourceTitle && (
                              <span className="px-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                                Source:{" "}
                                <span className="underline">
                                  {msg.sourceTitle}
                                </span>
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    {/* Input */}
                    <form
                      onSubmit={handlePreviewSubmit}
                      className="mt-3 flex gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800"
                    >
                      <input
                        type="text"
                        value={previewInput}
                        onChange={(e) => setPreviewInput(e.target.value)}
                        placeholder={
                          config.placeholder ||
                          "Ask about projects, skills, or experience..."
                        }
                        className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                      <button
                        type="submit"
                        style={{ backgroundColor: safeAccent }}
                        className="rounded-lg px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
                      >
                        Send
                      </button>
                    </form>

                    {/* Branding */}
                    <div className="mt-2.5 border-t border-zinc-100 pt-2 text-center text-[11px] text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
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
                )}

                {/* Popup greeting bubble above trigger when closed */}
                {!isOpen && showPopupBubble && (
                  <div
                    role="status"
                    onClick={() => {
                      setShowPopupBubble(false);
                      setIsOpen(true);
                    }}
                    className="flex max-w-[260px] cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-900 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <span className="flex-1">{popupLabel}</span>
                    <button
                      type="button"
                      aria-label="Dismiss preview greeting"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowPopupBubble(false);
                      }}
                      className="text-sm leading-none text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      ×
                    </button>
                  </div>
                )}

                {/* Floating launcher button */}
                <button
                  type="button"
                  onClick={() => {
                    if (!isOpen) setShowPopupBubble(false);
                    setIsOpen((prev) => !prev);
                  }}
                  aria-label={isOpen ? "Close preview chat" : "Open preview chat"}
                  style={{ backgroundColor: safeAccent }}
                  className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full text-white shadow-lg transition-transform hover:scale-105"
                >
                  {isOpen ? (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 fill-none stroke-current stroke-2"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  ) : showAvatar && safeAvatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={safeAvatarUrl}
                      alt="Bot launcher avatar"
                      onError={() => setFailedAvatarUrl(safeAvatarUrl)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-5 w-5 fill-none stroke-current stroke-2"
                    >
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
