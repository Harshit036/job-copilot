import type { Agent, EmitFn, ParsedResume, ModelConfig } from "./types";
import { assembleLatex } from "../latex-utils";

// Pure code agent — stitches preamble + header + rewritten sections + epilogue
export class AssemblerAgent implements Agent<ParsedResume, string> {
  readonly id = "assembler";
  readonly name = "Assembler";
  readonly description = "Stitching rewritten sections back into the original LaTeX skeleton";

  async run(input: ParsedResume, emit: EmitFn, _config?: ModelConfig): Promise<string> {
    const result = assembleLatex(input);
    emit({
      type: "agent_token",
      agentId: this.id,
      token: `Assembled ${result.split("\n").length} lines of LaTeX.`,
    });
    return result;
  }
}
