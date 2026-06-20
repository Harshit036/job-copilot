import type { Agent, EmitFn, ParsedResume, ModelConfig } from "./types";
import { parseLatex } from "../latex-utils";

export interface ResumeParserInput {
  latexResume: string;
}

// Pure code agent — no LLM call needed
export class ResumeParserAgent implements Agent<ResumeParserInput, ParsedResume> {
  readonly id = "resume-parser";
  readonly name = "Resume Parser";
  readonly description = "Splitting LaTeX into preamble, header, and named sections";

  async run(input: ResumeParserInput, emit: EmitFn, _config?: ModelConfig): Promise<ParsedResume> {
    const parsed = parseLatex(input.latexResume);

    const sectionNames = parsed.sections.map((s) => `"${s.name}"`).join(", ");
    emit({
      type: "agent_token",
      agentId: this.id,
      token: `Found ${parsed.sections.length} section(s): ${sectionNames}\n`,
    });

    const rewriteCount = parsed.sections.filter((s) => s.shouldRewrite).length;
    emit({
      type: "agent_token",
      agentId: this.id,
      token: `${rewriteCount} section(s) queued for rewrite, ${parsed.sections.length - rewriteCount} will pass through unchanged.`,
    });

    return parsed;
  }
}
