import type { EmitFn } from "../agents/types";
import type { ModelConfig } from "../llm-client";
import { streamChatUnified } from "../llm-client";
import { stripCodeFences } from "../latex-utils";

export interface SinglePromptInput {
  jobDescription: string;
  latexResume: string;
}

const SYSTEM = `You are an expert resume writer and LaTeX specialist. Tailor the provided LaTeX resume to better match the job description.

STRICT RULES:
1. Return ONLY the complete LaTeX code. No explanations, no markdown fences, no prose.
2. Preserve ALL LaTeX structure: \\documentclass, preamble, \\begin{document}, \\end{document}.
3. NEVER add or remove \\section, \\begin{}, \\end{} environments.
4. NEVER change the number of \\item entries in any list.
5. NEVER change dates, company names, school names, or URLs.
6. Only change human-readable text content to match job requirements.
7. Weave in relevant keywords from the job description naturally.`;

export async function runSinglePrompt(
  input: SinglePromptInput,
  config: ModelConfig,
  emit: EmitFn
): Promise<void> {
  const { jobDescription, latexResume } = input;

  emit({ type: "pipeline_start", totalSteps: 1 });

  const agentId = "resume-tailor";
  emit({
    type: "agent_start",
    agentId,
    agentName: "Resume Tailor",
    description: `Tailoring resume with ${config.model}`,
  });

  let raw = "";
  await streamChatUnified(
    config,
    [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `JOB DESCRIPTION:\n${jobDescription}\n\nLATEX RESUME:\n${latexResume}\n\nReturn the complete tailored LaTeX resume:`,
      },
    ],
    (token) => {
      raw += token;
      emit({ type: "agent_token", agentId, token });
    }
  );

  const latex = stripCodeFences(raw);
  emit({
    type: "agent_complete",
    agentId,
    summary: "Resume tailored successfully",
  });
  emit({ type: "pipeline_complete", latex });
}
