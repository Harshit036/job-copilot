import type { ParsedResume, ResumeSection } from "./agents/types";

const SKIP_SECTIONS = new Set([
  "education",
  "references",
  "contact",
  "publications",
  "certifications",
  "awards",
  "honors",
  "languages",
  "hobbies",
  "interests",
]);

function shouldRewrite(sectionName: string): boolean {
  return !SKIP_SECTIONS.has(sectionName.toLowerCase().trim());
}

export function parseLatex(latex: string): ParsedResume {
  const beginDoc = latex.indexOf("\\begin{document}");
  const endDoc = latex.lastIndexOf("\\end{document}");

  if (beginDoc === -1 || endDoc === -1) {
    // No document environment — treat the whole thing as one rewritable section
    return {
      preamble: "",
      header: "",
      sections: [{ name: "document", rawLatex: latex, shouldRewrite: true }],
      epilogue: "",
    };
  }

  const preamble = latex.slice(0, beginDoc + "\\begin{document}".length);
  const body = latex.slice(beginDoc + "\\begin{document}".length, endDoc);
  const epilogue = latex.slice(endDoc); // includes \end{document}

  // Find all \section or \section* starts inside body
  const sectionRe = /\\section\*?\s*\{([^}]+)\}/g;
  const matches: Array<{ name: string; index: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = sectionRe.exec(body)) !== null) {
    matches.push({ name: m[1].trim(), index: m.index });
  }

  const header = matches.length > 0 ? body.slice(0, matches[0].index) : body;
  const sections: ResumeSection[] = [];

  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : body.length;
    sections.push({
      name: matches[i].name,
      rawLatex: body.slice(start, end),
      shouldRewrite: shouldRewrite(matches[i].name),
    });
  }

  return { preamble, header, sections, epilogue };
}

export function assembleLatex(parsed: ParsedResume): string {
  const body = parsed.header + parsed.sections.map((s) => s.rawLatex).join("");
  return parsed.preamble + body + parsed.epilogue;
}

// ── Post-processing helpers ────────────────────────────────────────────────

export function stripCodeFences(text: string): string {
  return text
    .replace(/^```(?:latex|tex|plaintext)?\n?/im, "")
    .replace(/\n?```$/im, "")
    .trim();
}

// ── Validation ─────────────────────────────────────────────────────────────

function countBalanced(text: string, open: string, close: string): number {
  let depth = 0;
  for (let i = 0; i < text.length - open.length + 1; i++) {
    if (text.startsWith(open, i)) depth++;
    else if (text.startsWith(close, i)) depth--;
  }
  return depth;
}

function countOccurrences(text: string, pattern: string): number {
  let count = 0;
  let pos = 0;
  while ((pos = text.indexOf(pattern, pos)) !== -1) {
    count++;
    pos += pattern.length;
  }
  return count;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateSection(
  original: string,
  rewritten: string
): ValidationResult {
  if (!rewritten.trim()) return { valid: false, reason: "empty output" };

  const braceDiff = countBalanced(rewritten, "{", "}");
  if (braceDiff !== 0)
    return { valid: false, reason: `unbalanced braces (${braceDiff > 0 ? "+" : ""}${braceDiff})` };

  const origItems = countOccurrences(original, "\\item");
  const newItems = countOccurrences(rewritten, "\\item");
  if (origItems > 0 && newItems !== origItems)
    return {
      valid: false,
      reason: `\\item count changed (${origItems} → ${newItems})`,
    };

  const origBegins = countOccurrences(original, "\\begin{");
  const newBegins = countOccurrences(rewritten, "\\begin{");
  if (origBegins !== newBegins)
    return {
      valid: false,
      reason: `\\begin count changed (${origBegins} → ${newBegins})`,
    };

  const origEnds = countOccurrences(original, "\\end{");
  const newEnds = countOccurrences(rewritten, "\\end{");
  if (origEnds !== newEnds)
    return {
      valid: false,
      reason: `\\end count changed (${origEnds} → ${newEnds})`,
    };

  return { valid: true };
}
