import { NextRequest } from "next/server";

const OLLAMA_BASE = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";

export async function POST(req: NextRequest) {
  const { jobDescription, latexResume, model } = await req.json();

  if (!jobDescription || !latexResume) {
    return Response.json({ error: "jobDescription and latexResume are required" }, { status: 400 });
  }

  const systemPrompt = `You are an expert resume writer and LaTeX specialist.
Your task is to rewrite the provided LaTeX resume to better align with the given job description.

Rules:
- Preserve all LaTeX formatting, document class, packages, and structure exactly.
- Only modify the content (text inside commands), not the LaTeX skeleton.
- Highlight relevant skills, experiences, and achievements that match the job description.
- Reorder bullet points to surface the most relevant ones first.
- Use keywords and phrases from the job description naturally.
- Do NOT fabricate experience or skills the candidate does not have.
- Do NOT add new sections or remove existing sections.
- Return ONLY the complete LaTeX code, with no explanation or markdown fences.`;

  const userPrompt = `JOB DESCRIPTION:
${jobDescription}

ORIGINAL LATEX RESUME:
${latexResume}

Rewrite the LaTeX resume to align with the job description above.`;

  const ollamaRes = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: model ?? "llama3",
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!ollamaRes.ok) {
    const text = await ollamaRes.text();
    return Response.json({ error: `Ollama error: ${text}` }, { status: 502 });
  }

  // Stream Ollama NDJSON → stream plain text back to the client
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const reader = ollamaRes.body!.getReader();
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
            const token = json.message?.content ?? "";
            if (token) controller.enqueue(encoder.encode(token));
            if (json.done) {
              controller.close();
              return;
            }
          } catch {
            // skip malformed lines
          }
        }
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
