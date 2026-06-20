import type { EmitFn, ParsedResume, ResumeSection } from "./agents/types";
import { JDAnalyzerAgent } from "./agents/jd-analyzer";
import { ResumeParserAgent } from "./agents/resume-parser";
import { SectionRewriterAgent } from "./agents/section-rewriter";
import { AssemblerAgent } from "./agents/assembler";

const jdAnalyzer = new JDAnalyzerAgent();
const resumeParser = new ResumeParserAgent();
const sectionRewriter = new SectionRewriterAgent();
const assembler = new AssemblerAgent();

export interface PipelineInput {
  jobDescription: string;
  latexResume: string;
  model: string;
}

export async function runPipeline(
  input: PipelineInput,
  emit: EmitFn
): Promise<void> {
  const { jobDescription, latexResume, model } = input;

  emit({ type: "pipeline_start", totalSteps: 4 });

  // ── Step 1: Analyze JD ──────────────────────────────────────────────────
  emit({
    type: "agent_start",
    agentId: jdAnalyzer.id,
    agentName: jdAnalyzer.name,
    description: jdAnalyzer.description,
  });
  const jdSignals = await jdAnalyzer.run({ jobDescription }, emit, model);
  emit({
    type: "agent_complete",
    agentId: jdAnalyzer.id,
    summary: `Role: ${jdSignals.role} · ${jdSignals.requiredSkills.length} required skills identified`,
  });

  // ── Step 2: Parse resume ────────────────────────────────────────────────
  emit({
    type: "agent_start",
    agentId: resumeParser.id,
    agentName: resumeParser.name,
    description: resumeParser.description,
  });
  const parsed = await resumeParser.run({ latexResume }, emit, model);
  emit({
    type: "agent_complete",
    agentId: resumeParser.id,
    summary: `${parsed.sections.length} sections parsed`,
  });

  // ── Step 3: Rewrite sections (loop) ────────────────────────────────────
  const rewritableSections = parsed.sections.filter((s) => s.shouldRewrite);
  const rewrittenSections: ResumeSection[] = [];

  for (let i = 0; i < parsed.sections.length; i++) {
    const section = parsed.sections[i];

    if (!section.shouldRewrite) {
      rewrittenSections.push(section);
      continue;
    }

    const loopIndex = rewritableSections.indexOf(section) + 1;
    emit({
      type: "loop_step",
      current: loopIndex,
      total: rewritableSections.length,
      label: section.name,
    });
    emit({
      type: "agent_start",
      agentId: sectionRewriter.id,
      agentName: sectionRewriter.name,
      description: `Rewriting "${section.name}"`,
    });

    const rewritten = await sectionRewriter.run(
      { section, jdSignals },
      emit,
      model
    );
    rewrittenSections.push(rewritten);

    emit({
      type: "agent_complete",
      agentId: sectionRewriter.id,
      summary: `"${section.name}" rewritten`,
    });
  }

  // ── Step 4: Assemble ────────────────────────────────────────────────────
  emit({
    type: "agent_start",
    agentId: assembler.id,
    agentName: assembler.name,
    description: assembler.description,
  });
  const finalParsed: ParsedResume = {
    ...parsed,
    sections: rewrittenSections,
  };
  const finalLatex = await assembler.run(finalParsed, emit, model);
  emit({
    type: "agent_complete",
    agentId: assembler.id,
    summary: "LaTeX assembled successfully",
  });

  emit({ type: "pipeline_complete", latex: finalLatex });
}
