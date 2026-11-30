import type { Metadata } from "next";
import { ThemeCustomizer } from "@/app/customize/theme-customizer";

export const metadata: Metadata = {
  title: "Customise Bot — Portfolio AI Chatbot",
  description:
    "Configure and preview your embeddable ro-bot portfolio chatbot theme.",
};

export default function CustomizePage() {
  return <ThemeCustomizer />;
}
