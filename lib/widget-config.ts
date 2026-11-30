export interface WidgetConfig {
  title?: string;
  greeting?: string;
  placeholder?: string;
  accentColor?: string;
  avatarUrl?: string;
  position?: "bottom-right" | "bottom-left";
  starterQuestions?: string[];
}

export const DEFAULT_WIDGET_CONFIG: Required<
  Pick<
    WidgetConfig,
    | "title"
    | "greeting"
    | "placeholder"
    | "accentColor"
    | "avatarUrl"
    | "position"
    | "starterQuestions"
  >
> = {
  title: "Chat with me",
  greeting:
    "Hi! Ask me about my experience, projects, tech stack, or availability.",
  placeholder: "Ask about experience, projects, or availability...",
  accentColor: "#2563eb",
  avatarUrl: "",
  position: "bottom-right",
  starterQuestions: [
    "Tell me about your work experience and recent roles.",
    "Which project are you most proud of, and what was your impact?",
    "What is your core tech stack and strongest skills?",
    "Are you open to new roles, and how can I contact you?",
  ],
};

const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function sanitizeHexColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : undefined;
}

export function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function sanitizeText(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

export function parseWidgetSearchParams(
  params: Record<string, string | string[] | undefined>
): WidgetConfig {
  const first = (key: string): string | undefined => {
    const val = params[key];
    return Array.isArray(val) ? val[0] : val;
  };

  let starterQuestions: string[] = [...DEFAULT_WIDGET_CONFIG.starterQuestions];
  const rawQuestions = first("questions");
  if (rawQuestions) {
    try {
      const parsed = JSON.parse(rawQuestions) as unknown;
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0
          )
          .map((item) => item.trim().slice(0, 120))
          .slice(0, 4);
        if (cleaned.length > 0) {
          starterQuestions = cleaned;
        }
      }
    } catch {
      // Ignore malformed starterQuestions JSON
    }
  }

  return {
    title: sanitizeText(first("title"), 80) ?? DEFAULT_WIDGET_CONFIG.title,
    greeting:
      sanitizeText(first("greeting"), 240) ?? DEFAULT_WIDGET_CONFIG.greeting,
    placeholder:
      sanitizeText(first("placeholder"), 120) ??
      DEFAULT_WIDGET_CONFIG.placeholder,
    accentColor:
      sanitizeHexColor(first("accentColor")) ??
      DEFAULT_WIDGET_CONFIG.accentColor,
    avatarUrl: sanitizeImageUrl(first("avatarUrl")),
    starterQuestions,
  };
}
