import { execFile } from "child_process";
import { promisify } from "util";
import { writeFile, readFile, rm, mkdir } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { randomUUID } from "crypto";

const execFileAsync = promisify(execFile);

export async function POST(req: Request) {
  const { latex } = (await req.json()) as { latex: string };
  if (!latex) return Response.json({ error: "latex is required" }, { status: 400 });

  // Check pdflatex availability
  try {
    await execFileAsync("which", ["pdflatex"]);
  } catch {
    return Response.json(
      { error: "pdflatex not found. Install MacTeX or TexLive to enable PDF compilation." },
      { status: 501 }
    );
  }

  const workDir = path.join(tmpdir(), `resume-${randomUUID()}`);
  const texFile = path.join(workDir, "resume.tex");

  try {
    await mkdir(workDir, { recursive: true });
    await writeFile(texFile, latex, "utf-8");

    // Run pdflatex twice so cross-references resolve correctly
    const opts = {
      cwd: workDir,
      timeout: 30_000,
    };
    const args = [
      "-interaction=nonstopmode",
      "-halt-on-error",
      "-output-directory",
      workDir,
      texFile,
    ];

    await execFileAsync("pdflatex", args, opts).catch(() => {
      // First pass may produce warnings — continue to second pass
    });
    await execFileAsync("pdflatex", args, opts);

    const pdfPath = path.join(workDir, "resume.pdf");
    const pdf = await readFile(pdfPath);

    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="resume.pdf"',
      },
    });
  } catch (err) {
    // Try to return pdflatex log for debugging
    let log = "";
    try {
      log = await readFile(path.join(workDir, "resume.log"), "utf-8");
      // Only return the last 60 lines — the error is usually at the end
      log = log.split("\n").slice(-60).join("\n");
    } catch {}
    return Response.json(
      { error: "pdflatex compilation failed", log },
      { status: 422 }
    );
  } finally {
    rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
