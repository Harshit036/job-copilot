"use client";

import { useState, useCallback } from "react";

interface Props {
  latex: string;
}

type Tab = "pdf" | "latex";

export function ResumeOutput({ latex }: Props) {
  const [tab, setTab] = useState<Tab>("pdf");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [compiling, setCompiling] = useState(false);
  const [copied, setCopied] = useState(false);

  const compile = useCallback(async () => {
    setCompiling(true);
    setPdfError(null);
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setPdfUrl(null);

    try {
      const res = await fetch("/api/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ latex }),
      });

      if (!res.ok) {
        const json = await res.json();
        setPdfError(json.error ?? "Compilation failed");
        return;
      }

      const blob = await res.blob();
      setPdfUrl(URL.createObjectURL(blob));
      setTab("pdf");
    } catch (err) {
      setPdfError(String(err));
    } finally {
      setCompiling(false);
    }
  }, [latex, pdfUrl]);

  const copyLatex = useCallback(async () => {
    await navigator.clipboard.writeText(latex);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [latex]);

  const downloadTex = useCallback(() => {
    const blob = new Blob([latex], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "resume.tex";
    a.click();
    URL.revokeObjectURL(url);
  }, [latex]);

  const downloadPdf = useCallback(() => {
    if (!pdfUrl) return;
    const a = document.createElement("a");
    a.href = pdfUrl;
    a.download = "resume.pdf";
    a.click();
  }, [pdfUrl]);

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Tab bar + actions */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex gap-1 bg-gray-900 rounded-lg p-1">
          {(["pdf", "latex"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                tab === t
                  ? "bg-gray-700 text-white"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              {t === "pdf" ? "PDF Preview" : "LaTeX Code"}
            </button>
          ))}
        </div>

        <div className="flex gap-2 flex-wrap">
          <button
            onClick={compile}
            disabled={compiling}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-md text-xs font-medium transition-colors"
          >
            {compiling ? "Compiling…" : pdfUrl ? "Recompile PDF" : "Compile PDF"}
          </button>
          {pdfUrl && (
            <button
              onClick={downloadPdf}
              className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-md text-xs font-medium transition-colors"
            >
              Download PDF
            </button>
          )}
          <button
            onClick={copyLatex}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-md text-xs font-medium transition-colors"
          >
            {copied ? "Copied!" : "Copy LaTeX"}
          </button>
          <button
            onClick={downloadTex}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-md text-xs font-medium transition-colors"
          >
            Download .tex
          </button>
        </div>
      </div>

      {/* PDF compile error */}
      {pdfError && (
        <div className="rounded-lg bg-red-950 border border-red-800 p-3 text-xs text-red-300">
          <p className="font-semibold mb-1">{pdfError}</p>
          <p className="text-red-400">
            Make sure MacTeX or TeX Live is installed and <code>pdflatex</code> is in your PATH.
          </p>
        </div>
      )}

      {/* Tab content */}
      <div className="flex-1 min-h-0">
        {tab === "pdf" ? (
          pdfUrl ? (
            <iframe
              src={pdfUrl}
              className="w-full h-full rounded-lg border border-gray-700 bg-white"
              title="Resume PDF Preview"
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-500 text-sm border border-dashed border-gray-700 rounded-lg">
              <span>No PDF compiled yet.</span>
              <button
                onClick={compile}
                disabled={compiling}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-sm transition-colors"
              >
                {compiling ? "Compiling…" : "Compile PDF"}
              </button>
              <p className="text-xs text-gray-600">Requires pdflatex (MacTeX / TeX Live)</p>
            </div>
          )
        ) : (
          <pre className="h-full overflow-auto bg-gray-900 border border-gray-700 rounded-lg p-4 text-xs font-mono text-gray-300 whitespace-pre">
            {latex}
          </pre>
        )}
      </div>
    </div>
  );
}
