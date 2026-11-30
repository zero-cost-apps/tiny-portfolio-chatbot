import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "Step-by-step guide to indexing a public portfolio website, chatting with source citations, and embedding the bots-everywhere widget.",
  alternates: {
    canonical: "/docs",
  },
  openGraph: {
    title: "Documentation | bots-everywhere",
    description:
      "Learn how to index your public portfolio website and embed the bots-everywhere AI chatbot in minutes.",
    url: "/docs",
  },
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 font-sans">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              How to Use Portfolio AI Chatbot
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Turn any public portfolio website into a grounded Q&amp;A chatbot
              in a few seconds.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Back to Chatbot
          </Link>
        </header>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6 space-y-4">
          <h2 className="text-lg font-medium">Quick Start (3 Steps)</h2>
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            <li>
              <strong>Paste a public portfolio link:</strong> Enter a full{" "}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
                https://
              </code>{" "}
              (or{" "}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
                http://
              </code>
              ) URL for a public portfolio website and click{" "}
              <strong>Build chatbot</strong>.
            </li>
            <li>
              <strong>Wait for indexing:</strong> The app reads public pages on
              that website and shows a summary along with a shareable direct
              link (<code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">/bots/&lt;portfolioId&gt;</code>).
              You can open that link anytime to chat directly without
              re-submitting the website.
            </li>
            <li>
              <strong>Ask questions:</strong> Type your own question or click
              one of the example prompts. Answers are written in the portfolio
              owner&apos;s first-person voice (&ldquo;I built&hellip;&rdquo;)
              with clickable source links underneath.
            </li>
          </ol>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6 space-y-3">
          <h2 className="text-lg font-medium">Good Questions to Try</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-700 dark:text-zinc-300">
            <li>&ldquo;Tell me about your work experience and recent roles.&rdquo;</li>
            <li>&ldquo;Which project are you most proud of, and what was your impact?&rdquo;</li>
            <li>&ldquo;What is your core tech stack and strongest skills?&rdquo;</li>
            <li>&ldquo;Are you open to new roles, and how can I contact you?&rdquo;</li>
          </ul>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6 space-y-4">
          <h2 className="text-lg font-medium">What It Can &amp; Cannot Read</h2>
          <div className="grid gap-4 sm:grid-cols-2 text-sm">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20 space-y-2">
              <div className="font-medium text-emerald-900 dark:text-emerald-200">
                Supported
              </div>
              <ul className="list-disc space-y-1 pl-4 text-emerald-800 dark:text-emerald-300">
                <li>Public web pages (HTML) on the same website domain</li>
                <li>
                  Public Markdown (<code className="font-mono text-xs">.md</code>)
                  and plain text (<code className="font-mono text-xs">.txt</code>)
                  pages such as <code className="font-mono text-xs">llms.txt</code>
                </li>
                <li>Pages listed in the site&apos;s sitemap or linked internally</li>
              </ul>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950 space-y-2">
              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                Not Supported
              </div>
              <ul className="list-disc space-y-1 pl-4 text-zinc-600 dark:text-zinc-400">
                <li>Private, password-protected, or login-gated pages</li>
                <li>Localhost, private network, or non-HTTP links</li>
                <li>PDFs, images, videos, or external third-party domains</li>
                <li>Sites that block crawling in <code className="font-mono text-xs">robots.txt</code></li>
              </ul>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6 space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <h2 className="text-lg font-medium text-zinc-900 dark:text-zinc-100">
            Accuracy, Specific Pages &amp; Embedding
          </h2>
          <p>
            <strong>No guessing:</strong> The chatbot only answers using text
            saved from the active portfolio. If a question asks about something
            that isn&apos;t mentioned on the website, it will tell you it
            couldn&apos;t find that information rather than making up details.
          </p>
          <p>
            <strong>Re-submitting or updating a site:</strong> If a website is
            already indexed, submitting its link again immediately returns the
            existing chatbot ID so you can start chatting right away. If the
            portfolio website changed, click <strong>Refresh content</strong>{" "}
            to re-crawl its pages and replace the saved excerpts while keeping
            the same{" "}
            <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
              /bots/&lt;portfolioId&gt;
            </code>{" "}
            link.
          </p>
          <p>
            <strong>Missed a page?</strong> Use the{" "}
            <strong>Index a specific page</strong> box to add or update any
            individual URL on the same domain.
          </p>
          <p>
            <strong>Embed on your website:</strong> Copy the{" "}
            <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
              bots-everywhere
            </code>{" "}
            script snippet shown after indexing and customize{" "}
            <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
              window.roBotConfig
            </code>{" "}
            (title, greeting, accent color, position, starter questions) right
            in your HTML.
          </p>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6 space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
          <h2 className="text-lg font-medium text-zinc-900 dark:text-zinc-100">
            Troubleshooting
          </h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>&ldquo;No readable text found&rdquo;:</strong> The page
              may rely heavily on client-side JavaScript or contain only
              images. Try linking directly to a text-rich page (such as an{" "}
              <code className="font-mono text-xs">/about</code> or{" "}
              <code className="font-mono text-xs">/llms.txt</code> URL).
            </li>
            <li>
              <strong>&ldquo;Disallowed by robots.txt&rdquo; or blocked URL:</strong>{" "}
              The website owner restricted automated reading, or the URL points
              to a private/local address.
            </li>
            <li>
              <strong>Temporary rate limit or service error:</strong> Wait a
              moment and try sending your question again.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
