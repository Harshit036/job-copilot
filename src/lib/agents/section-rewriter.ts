import type { Agent, EmitFn, JDSignals, ResumeSection, ModelConfig } from "./types";
import { streamChatUnified } from "../llm-client";
import { stripCodeFences, validateSection } from "../latex-utils";

export interface SectionRewriterInput {
  section: ResumeSection;
  jdSignals: JDSignals;
}

const MAX_RETRIES = 2;

function buildSystemPrompt(): string {
  return `You are a LaTeX resume editor. Your ONLY job is to rewrite the TEXT CONTENT of a single resume section to better match a target job description.

STRICT RULES — violating any rule means failure:
1. Return ONLY the LaTeX for this section. No explanations, no markdown code fences.
2. NEVER add, remove, or rename any LaTeX command (\\section, \\item, \\begin, \\end, \\textbf, \\href, etc.).
3. NEVER change the number of \\item entries.
4. NEVER add or remove \\begin{} / \\end{} environments.
5. You may ONLY change the human-readable text that appears after \\item or inside text commands like \\textbf{}, \\textit{}.
6. Keep all dates, company names, school names, and URLs exactly as they are.
7. Use keywords from the job requirements naturally in the rewritten text.`;
}

function buildUserPrompt(input: SectionRewriterInput): string {
  const { jdSignals, section } = input;
  return `TARGET ROLE: ${jdSignals.role}
KEYWORDS TO WEAVE IN: ${jdSignals.keywords.concat(jdSignals.requiredSkills).join(", ")}
TONE: ${jdSignals.tone}

SECTION TO REWRITE (name: ${section.name}):
${section.rawLatex}

Return only the rewritten LaTeX section:`;
}

export class SectionRewriterAgent
  implements Agent<SectionRewriterInput, ResumeSection>
{
  readonly id = "section-rewriter";
  readonly name = "Section Rewriter";
  readonly description = "Rewriting section content to match job requirements";

  async run(
    input: SectionRewriterInput,
    emit: EmitFn,
    config?: ModelConfig
  ): Promise<ResumeSection> {
    if (!config) throw new Error("SectionRewriterAgent requires a ModelConfig");

    const { section } = input;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      let raw = "";
      await streamChatUnified(
        config,
        [
          { role: "system", content: buildSystemPrompt() },
          { role: "user", content: buildUserPrompt(input) },
        ],
        (token) => {
          raw += token;
          emit({ type: "agent_token", agentId: this.id, token });
        }
      );

      const rewritten = stripCodeFences(raw);
      const { valid, reason } = validateSection(section.rawLatex, rewritten);

      if (valid) {
        return { ...section, rawLatex: rewritten };
      }

      emit({
        type: "agent_token",
        agentId: this.id,
        token: `\n[Validation failed: ${reason}. ${attempt < MAX_RETRIES ? "Retrying…" : "Using original."}]\n`,
      });
    }

    return section;
  }
}
