import type { Agent, EmitFn, JDSignals, ModelConfig } from "./types";
import { streamChatUnified } from "../llm-client";

export interface JDAnalyzerInput {
  jobDescription: string;
}

const SYSTEM = `You are a job description analyst. Extract the key information from the job description and return it as valid JSON only — no prose, no markdown fences.

JSON schema:
{
  "role": "string — job title",
  "keywords": ["string — important domain/company keywords"],
  "requiredSkills": ["string — must-have technical and soft skills"],
  "preferredSkills": ["string — nice-to-have skills"],
  "responsibilities": ["string — key duties, 3-6 items"],
  "tone": "string — one of: technical, leadership, startup, enterprise, creative, research"
}`;

export class JDAnalyzerAgent implements Agent<JDAnalyzerInput, JDSignals> {
  readonly id = "jd-analyzer";
  readonly name = "JD Analyzer";
  readonly description = "Extracting role requirements, skills, and keywords from the job description";

  async run(
    input: JDAnalyzerInput,
    emit: EmitFn,
    config?: ModelConfig
  ): Promise<JDSignals> {
    if (!config) throw new Error("JDAnalyzerAgent requires a ModelConfig");

    let raw = "";
    await streamChatUnified(
      config,
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: `JOB DESCRIPTION:\n${input.jobDescription}` },
      ],
      (token) => {
        raw += token;
        emit({ type: "agent_token", agentId: this.id, token });
      }
    );

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("JD Analyzer returned no JSON");

    const signals: JDSignals = JSON.parse(jsonMatch[0]);
    return signals;
  }
}
