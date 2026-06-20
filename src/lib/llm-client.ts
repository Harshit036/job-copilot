import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { streamChat as streamOllama } from "./ollama";

export interface ModelConfig {
  provider: "ollama" | "claude" | "openai";
  model: string;
  apiKey?: string;
  baseUrl?: string;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function streamChatUnified(
  config: ModelConfig,
  messages: ChatMessage[],
  onToken: (token: string) => void
): Promise<string> {
  switch (config.provider) {
    case "ollama":
      return streamOllama(config.model, messages, onToken, config.baseUrl);
    case "claude":
      return streamClaude(config, messages, onToken);
    case "openai":
      return streamOpenAI(config, messages, onToken);
  }
}

async function streamClaude(
  config: ModelConfig,
  messages: ChatMessage[],
  onToken: (token: string) => void
): Promise<string> {
  if (!config.apiKey) throw new Error("Claude API key is required");

  const client = new Anthropic({ apiKey: config.apiKey });

  const systemMsg = messages.find((m) => m.role === "system")?.content;
  const chatMessages = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const stream = client.messages.stream({
    model: config.model,
    max_tokens: 8192,
    thinking: { type: "adaptive" },
    ...(systemMsg ? { system: systemMsg } : {}),
    messages: chatMessages,
  });

  let fullText = "";
  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      fullText += event.delta.text;
      onToken(event.delta.text);
    }
  }
  return fullText;
}

async function streamOpenAI(
  config: ModelConfig,
  messages: ChatMessage[],
  onToken: (token: string) => void
): Promise<string> {
  if (!config.apiKey) throw new Error("OpenAI API key is required");

  const client = new OpenAI({ apiKey: config.apiKey });

  const stream = await client.chat.completions.create({
    model: config.model,
    messages,
    stream: true,
  });

  let fullText = "";
  for await (const chunk of stream) {
    const token = chunk.choices[0]?.delta?.content ?? "";
    if (token) {
      fullText += token;
      onToken(token);
    }
  }
  return fullText;
}
