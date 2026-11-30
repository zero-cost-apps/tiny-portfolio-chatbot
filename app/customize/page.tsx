import type { Metadata } from "next";
import { ThemeCustomizer } from "@/app/customize/theme-customizer";

export const metadata: Metadata = {
  title: "Customise Bot Theme",
  description:
    "Configure and preview your embeddable bots-everywhere portfolio chatbot widget with custom colors, greetings, avatar, and starter questions.",
  alternates: {
    canonical: "/customize",
  },
  openGraph: {
    title: "Customise Bot Theme | bots-everywhere",
    description:
      "Customize your embeddable portfolio AI chatbot theme, greeting, avatar, and starter questions with live preview.",
    url: "/customize",
  },
};

export default function CustomizePage() {
  return <ThemeCustomizer />;
}
