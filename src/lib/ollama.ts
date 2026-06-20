export interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function streamChat(
  model: string,
  messages: OllamaMessage[],
  onToken: (token: string) => void,
  baseUrl?: string
): Promise<string> {
  const base = baseUrl ?? process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, stream: true, messages }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama ${res.status}: ${text}`);
  }

  let fullText = "";
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line);
        const token: string = json.message?.content ?? "";
        if (token) {
          fullText += token;
          onToken(token);
        }
        if (json.done) return fullText;
      } catch {
        // skip malformed NDJSON lines
      }
    }
  }

  return fullText;
}

export async function chatOnce(
  model: string,
  messages: OllamaMessage[],
  baseUrl?: string
): Promise<string> {
  return streamChat(model, messages, () => {}, baseUrl);
}
