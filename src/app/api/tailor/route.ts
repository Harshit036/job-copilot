import { runPipeline } from "@/lib/orchestrator";
import { runSinglePrompt } from "@/lib/strategies/single-prompt";
import type { PipelineEvent } from "@/lib/agents/types";
import type { ModelConfig } from "@/lib/llm-client";

export async function POST(req: Request) {
  const body = await req.json();
  const { jobDescription, latexResume, modelConfig } = body as {
    jobDescription: string;
    latexResume: string;
    modelConfig: ModelConfig;
  };

  if (!jobDescription || !latexResume || !modelConfig) {
    return Response.json(
      { error: "jobDescription, latexResume, and modelConfig are required" },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: PipelineEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // client disconnected
        }
      };

      try {
        if (modelConfig.provider === "ollama") {
          await runPipeline({ jobDescription, latexResume, modelConfig }, emit);
        } else {
          await runSinglePrompt({ jobDescription, latexResume }, modelConfig, emit);
        }
      } catch (err) {
        emit({ type: "error", message: String(err) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
