import type { ModelConfig } from "../llm-client";

// ── Shared domain types ────────────────────────────────────────────────────

export interface JDSignals {
  role: string;
  keywords: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  responsibilities: string[];
  tone: string;
}

export interface ResumeSection {
  name: string;
  rawLatex: string;
  shouldRewrite: boolean;
}

export interface ParsedResume {
  preamble: string;
  header: string;
  sections: ResumeSection[];
  epilogue: string;
}

export interface KeywordCoverage {
  matched: string[];
  missing: string[];
}

// ── SSE pipeline events ────────────────────────────────────────────────────

export type PipelineEvent =
  | { type: "pipeline_start"; totalSteps: number }
  | { type: "agent_start"; agentId: string; agentName: string; description: string }
  | { type: "agent_token"; agentId: string; token: string }
  | { type: "agent_complete"; agentId: string; summary: string }
  | { type: "loop_step"; current: number; total: number; label: string }
  | { type: "pipeline_complete"; latex: string; keywordCoverage?: KeywordCoverage }
  | { type: "error"; message: string };

export type EmitFn = (event: PipelineEvent) => void;

// ── Agent contract ──────────────────────────────────────────────────────────

export interface Agent<TInput, TOutput> {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  run(input: TInput, emit: EmitFn, config?: ModelConfig): Promise<TOutput>;
}

export type { ModelConfig };
