import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatGroq } from "@langchain/groq";
import { ChatOpenAI } from "@langchain/openai";
import {
  getChatProvider,
  getGroqConfig,
  getHuggingFaceConfig,
  type ChatProvider,
} from "@/lib/config";

export interface SelectedChatModel {
  provider: ChatProvider;
  modelName: string;
  model: BaseChatModel;
}

export function createChatModel(): SelectedChatModel {
  const provider = getChatProvider();

  if (provider === "huggingface") {
    const { apiKey, model: modelName, baseUrl } = getHuggingFaceConfig();
    console.info("[chat-model] Using Hugging Face Inference Router", {
      provider,
      model: modelName,
      baseUrl,
    });
    return {
      provider,
      modelName,
      model: new ChatOpenAI({
        apiKey,
        model: modelName,
        temperature: 0.2,
        maxTokens: 700,
        configuration: {
          baseURL: baseUrl,
        },
      }),
    };
  }

  const { apiKey, model: modelName } = getGroqConfig();
  console.info("[chat-model] Using Groq", {
    provider,
    model: modelName,
  });
  return {
    provider,
    modelName,
    model: new ChatGroq({
      apiKey,
      model: modelName,
      temperature: 0.2,
      maxTokens: 700,
    }),
  };
}
