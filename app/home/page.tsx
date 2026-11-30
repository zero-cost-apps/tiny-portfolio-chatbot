import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Turn Any Portfolio Website into an Embeddable AI Chatbot",
  description:
    "Create a grounded, first-person AI chatbot from your public portfolio URL in seconds. Customize the widget style, stream Markdown replies, and embed with one script tag.",
  alternates: {
    canonical: "/home",
  },
  openGraph: {
    title: `${SITE_NAME} — Embeddable AI Chatbot for Portfolios`,
    description:
      "Index your public portfolio pages and embed an AI chatbot that answers recruiters and visitors in your voice.",
    url: `${SITE_URL}/home`,
  },
  twitter: {
    title: `${SITE_NAME} — Embeddable AI Chatbot for Portfolios`,
    description:
      "Index your public portfolio pages and embed an AI chatbot that answers recruiters and visitors in your voice.",
  },
};

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Paste your portfolio URL",
    description:
      "We read your public HTML pages, Markdown files, and llms.txt—respecting robots.txt—and let you add any missed page individually.",
  },
  {
    step: "02",
    title: "Share or embed anywhere",
    description:
      "Get an instant /bots/<id> link right away, or copy a single <script> tag with your window.roBotConfig theme directly onto your website.",
  },
  {
    step: "03",
    title: "Answer visitors in your voice",
    description:
      "Visitors and recruiters get fast streaming Markdown replies grounded strictly in your site—never guessed personal details.",
  },
];

const FEATURES = [
  {
    title: "Zero signup to start",
    description:
      "Paste any public portfolio link and generate a shareable bot ID immediately—no account creation or dashboard friction.",
  },
  {
    title: "HTML-first customisation",
    description:
      "Define title, greeting, accent color, avatar image, position, and starter questions in window.roBotConfig without storing theme config in a database.",
  },
  {
    title: "3-second greeting popup",
    description:
      "Automatically greets visitors above the chat launcher after 3 seconds with a subtle chime so recruiters notice it right away.",
  },
  {
    title: "Single-page & refresh controls",
    description:
      "Refresh your entire portfolio index anytime, or index a specific URL on your domain when a crawler misses a subpage.",
  },
  {
    title: "Streaming Markdown replies",
    description:
      "Token-by-token responses formatted cleanly with lists, links, and code blocks inside a Shadow DOM isolated widget.",
  },
  {
    title: "Honest by design",
    description:
      "Answers only from your indexed content. If a visitor asks something missing from your site, the bot says so and logs the gap.",
  },
];

const EMBED_PREVIEW = `<script>
  window.roBotConfig = {
    botId: "your-portfolio-id",
    title: "Chat with me",
    greeting: "Hi! Ask me about my projects or experience.",
    accentColor: "#2563eb",
    position: "bottom-right"
  };
</script>
<script src="${SITE_URL}/widget.js" defer></script>`;

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 py-10 sm:px-6 lg:py-16">
        {/* Top bar */}
        <nav
          aria-label="Primary"
          className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200/80 pb-5 dark:border-zinc-800"
        >
          <Link
            href="/home"
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"
          >
            <span
              className="h-3 w-3 rounded-full bg-blue-600"
              aria-hidden="true"
            />
            <span>bots-everywhere</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link
              href="/docs"
              className="rounded-lg px-3 py-1.5 font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
            >
              Docs
            </Link>
            <Link
              href="/customize"
              className="rounded-lg px-3 py-1.5 font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
            >
              Customise Bot
            </Link>
            <Link
              href="/"
              className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              Build Your Bot
            </Link>
          </div>
        </nav>

        {/* Hero */}
        <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300">
              Free portfolio AI widget · No signup required
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white sm:text-5xl sm:leading-[1.1]">
              Turn your portfolio website into an AI that speaks for you.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-lg">
              Index your public portfolio pages in seconds and embed a
              first-person chatbot on your site. Built for recruiters and
              visitors who want quick answers about your work—grounded strictly
              in what you published.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700"
              >
                Create Your Bot Free
              </Link>
              <Link
                href="/customize"
                className="inline-flex items-center justify-center rounded-xl border border-zinc-300 bg-white px-5 py-3 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Customise Widget
              </Link>
              <Link
                href="/docs"
                className="inline-flex items-center justify-center px-3 py-3 text-sm font-medium text-zinc-600 underline decoration-zinc-300 underline-offset-4 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
              >
                Read the docs
              </Link>
            </div>
          </div>

          {/* Hero Visual Mock */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-lg dark:border-zinc-800 dark:bg-zinc-900 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full bg-blue-600"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium">Chat with me</span>
                </div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  alex.dev
                </span>
              </div>

              <div className="space-y-3 text-xs leading-relaxed">
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-xl bg-blue-600 px-3.5 py-2 text-white">
                    Which project are you most proud of, and what was your
                    impact?
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="max-w-[90%] rounded-xl bg-zinc-100 px-3.5 py-2.5 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100 space-y-1.5">
                    <p>
                      I led the redesign of our checkout API using{" "}
                      <strong>Next.js</strong> and <strong>Postgres</strong>,
                      cutting p95 latency by 42%.
                    </p>
                    <p className="text-zinc-500 dark:text-zinc-400">
                      Happy to share architecture notes from my case study!
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-400 dark:border-zinc-800 dark:bg-zinc-950">
                <span>Ask about experience, projects, or availability...</span>
                <span className="rounded-md bg-blue-600 px-2.5 py-1 font-medium text-white">
                  Send
                </span>
              </div>

              <div className="text-center text-[11px] text-zinc-400 dark:text-zinc-500">
                Built with{" "}
                <a
                  href="https://bots-everywhere.vercel.app/home"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-zinc-600 underline underline-offset-2 dark:text-zinc-300"
                >
                  bots-everywhere
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              From portfolio link to live widget in 3 steps
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              No vector database setup or prompt engineering required on your
              end.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-2.5"
              >
                <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                  STEP {item.step}
                </div>
                <h3 className="text-base font-medium">{item.title}</h3>
                <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* One-line embed section */}
        <section className="grid gap-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 lg:grid-cols-12 lg:items-center lg:p-8">
          <div className="space-y-3 lg:col-span-5">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Drop it into any site with one script
            </h2>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              Works with Next.js, plain HTML, Webflow, Astro, or any static
              portfolio. Style the launcher, avatar, greeting, and starter
              prompts inline with{" "}
              <code className="font-mono text-xs text-zinc-800 dark:text-zinc-200">
                window.roBotConfig
              </code>
              .
            </p>
            <div className="pt-1">
              <Link
                href="/customize"
                className="inline-flex items-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Open Theme Customiser
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7">
            <pre className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-200 dark:border-zinc-800">
              {EMBED_PREVIEW}
            </pre>
          </div>
        </section>

        {/* Features grid */}
        <section className="space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              Built for accuracy and speed
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Everything you need to let visitors explore your work naturally.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-2"
              >
                <h3 className="text-sm font-semibold">{feature.title}</h3>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="rounded-2xl border border-zinc-200 bg-zinc-900 px-6 py-10 text-center text-white dark:border-zinc-800 dark:bg-zinc-900 sm:px-10">
          <div className="mx-auto max-w-xl space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Ready to give your portfolio a voice?
            </h2>
            <p className="text-sm text-zinc-300">
              Paste your website URL, grab your bot ID, and embed it in under a
              minute.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/"
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500"
              >
                Index Your Portfolio
              </Link>
              <Link
                href="/docs"
                className="rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800"
              >
                View Docs
              </Link>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-6 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          <span>
            Built with{" "}
            <a
              href="https://bots-everywhere.vercel.app/home"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-zinc-700 underline underline-offset-2 dark:text-zinc-300"
            >
              bots-everywhere
            </a>
          </span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-zinc-900 dark:hover:text-white">
              App
            </Link>
            <Link
              href="/customize"
              className="hover:text-zinc-900 dark:hover:text-white"
            >
              Customise
            </Link>
            <Link
              href="/docs"
              className="hover:text-zinc-900 dark:hover:text-white"
            >
              Docs
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
