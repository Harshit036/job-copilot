import { runPipeline } from "@/lib/orchestrator";
import type { PipelineEvent } from "@/lib/agents/types";

export async function POST(req: Request) {
  const body = await req.json();
  const { jobDescription, latexResume, model } = body as {
    jobDescription: string;
    latexResume: string;
    model: string;
  };

  if (!jobDescription || !latexResume || !model) {
    return Response.json(
      { error: "jobDescription, latexResume, and model are required" },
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
        await runPipeline({ jobDescription, latexResume, model }, emit);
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
