export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://bots-everywhere.vercel.app"
).replace(/\/+$/, "");

export const SITE_NAME = "bots-everywhere";
export const SITE_TITLE =
  "bots-everywhere — Turn Any Portfolio Website into an Embeddable AI Chatbot";
export const SITE_DESCRIPTION =
  "Index any public portfolio website in seconds and embed a grounded, first-person AI chatbot with source links anywhere using one script tag.";
