"use client";

import { useState, useRef, useEffect } from "react";
import type { PipelineEvent, KeywordCoverage } from "@/lib/agents/types";
import type { ModelConfig } from "@/lib/llm-client";
import { ChainOfThought } from "./components/ChainOfThought";
import { ResumeOutput } from "./components/ResumeOutput";
import { ModelSelector } from "./components/ModelSelector";
import { LatexEditor } from "./components/LatexEditor";

const DEFAULT_CONFIG: ModelConfig = {
  provider: "ollama",
  model: "llama3",
  baseUrl: "http://localhost:11434",
};

type Status = "idle" | "running" | "done" | "error";

export default function Home() {
  const [jobDescription, setJobDescription] = useState("");
  const [latexResume, setLatexResume] = useState("");
  const [modelConfig, setModelConfig] = useState<ModelConfig>(() => {
    if (typeof window === "undefined") return DEFAULT_CONFIG;
    try {
      const saved = localStorage.getItem("job-assist-model-config");
      return saved ? JSON.parse(saved) : DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG;
    }
  });

  const [status, setStatus] = useState<Status>("idle");
  const [events, setEvents] = useState<PipelineEvent[]>([]);
  const [finalLatex, setFinalLatex] = useState("");
  const [keywordCoverage, setKeywordCoverage] = useState<KeywordCoverage | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const abortRef = useRef<AbortController | null>(null);

  // Persist model config (excluding API keys for security)
  useEffect(() => {
    const toSave: ModelConfig = { ...modelConfig, apiKey: undefined };
    localStorage.setItem("job-assist-model-config", JSON.stringify(toSave));
  }, [modelConfig]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEvents([]);
    setFinalLatex("");
    setKeywordCoverage(null);
    setErrorMsg("");
    setStatus("running");

    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription, latexResume, modelConfig }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error ?? "Server error");
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const line = part.replace(/^data: /, "").trim();
          if (!line) continue;
          try {
            const event: PipelineEvent = JSON.parse(line);
            setEvents((prev) => [...prev, event]);
            if (event.type === "pipeline_complete") {
              setFinalLatex(event.latex);
              setKeywordCoverage(event.keywordCoverage ?? null);
              setStatus("done");
            }
            if (event.type === "error") {
              setErrorMsg(event.message);
              setStatus("error");
            }
          } catch {}
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        setStatus("idle");
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
        setStatus("error");
      }
    } finally {
      if (status === "running") setStatus("done");
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    setStatus("idle");
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <header className="flex-shrink-0 border-b border-gray-800 px-4 py-2.5 flex items-center justify-between gap-4 min-h-0">
        <div className="flex-shrink-0">
          <h1 className="text-base font-semibold tracking-tight leading-tight">
            Job Assist{" "}
            <span className="text-gray-500 font-normal text-sm">— Resume Tailor</span>
          </h1>
          <p className="text-xs text-gray-600 leading-tight">
            {modelConfig.provider === "ollama"
              ? "4-agent pipeline · LaTeX-safe · local Ollama"
              : "single-prompt · LaTeX-safe · " + modelConfig.model}
          </p>
        </div>

        <ModelSelector value={modelConfig} onChange={setModelConfig} />
      </header>

      {/* ── Body: 3-column layout ────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 divide-x divide-gray-800">

        {/* Left panel — Inputs */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 w-80 flex-shrink-0 p-4 overflow-auto"
        >
          {/* Job Description */}
          <div className="flex flex-col gap-1.5" style={{ flex: "0 0 auto", minHeight: 160 }}>
            <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">
              Job Description
            </label>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description here…"
              required
              className="bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-600"
              style={{ height: 180 }}
            />
          </div>

          {/* LaTeX Resume — Monaco Editor */}
          <div className="flex flex-col gap-1.5 flex-1 min-h-0">
            <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">
              LaTeX Resume (.tex)
            </label>
            <div className="flex-1 min-h-0" style={{ minHeight: 200 }}>
              <LatexEditor
                value={latexResume}
                onChange={setLatexResume}
                height="100%"
                className="min-h-[200px]"
              />
            </div>
          </div>

          <div className="flex gap-2 flex-shrink-0">
            <button
              type="submit"
              disabled={status === "running"}
              className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors"
            >
              {status === "running" ? "Running…" : "Tailor Resume"}
            </button>
            {status === "running" && (
              <button
                type="button"
                onClick={handleStop}
                className="px-3 py-2.5 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors"
              >
                Stop
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-red-950 border border-red-800 p-3 text-xs text-red-300 flex-shrink-0">
              {errorMsg.includes("ECONNREFUSED") || errorMsg.includes("fetch failed") ? (
                <>
                  <p className="font-semibold">Cannot reach Ollama</p>
                  <p className="mt-1 text-red-400">
                    Run: <code className="font-mono">ollama serve</code>
                  </p>
                </>
              ) : (
                errorMsg
              )}
            </div>
          )}
        </form>

        {/* Middle panel — Chain of Thought */}
        <div className="flex flex-col flex-1 min-w-0 p-4 min-h-0">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex-shrink-0">
            Chain of Thought
          </h2>
          <div className="flex-1 min-h-0">
            <ChainOfThought events={events} running={status === "running"} />
          </div>
        </div>

        {/* Right panel — Resume Output */}
        <div className="flex flex-col flex-1 min-w-0 p-4 min-h-0 gap-3">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex-shrink-0">
            Resume Output
          </h2>

          {/* Keyword coverage badge */}
          {keywordCoverage && (
            <div className="flex-shrink-0 bg-gray-900 border border-gray-800 rounded-lg p-3 text-xs">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-medium text-gray-300">Keyword Coverage</span>
                <span className="text-gray-500">
                  {keywordCoverage.matched.length}/
                  {keywordCoverage.matched.length + keywordCoverage.missing.length}
                </span>
                <span
                  className={`ml-auto font-semibold ${
                    keywordCoverage.missing.length === 0
                      ? "text-green-400"
                      : keywordCoverage.matched.length >
                        keywordCoverage.missing.length
                      ? "text-yellow-400"
                      : "text-red-400"
                  }`}
                >
                  {Math.round(
                    (keywordCoverage.matched.length /
                      (keywordCoverage.matched.length +
                        keywordCoverage.missing.length)) *
                      100
                  )}
                  %
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {keywordCoverage.matched.map((kw) => (
                  <span
                    key={kw}
                    className="px-1.5 py-0.5 bg-green-950 text-green-400 border border-green-900 rounded text-[10px]"
                  >
                    {kw}
                  </span>
                ))}
                {keywordCoverage.missing.map((kw) => (
                  <span
                    key={kw}
                    className="px-1.5 py-0.5 bg-red-950 text-red-400 border border-red-900 rounded text-[10px]"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 min-h-0">
            {finalLatex ? (
              <ResumeOutput latex={finalLatex} />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-600 text-sm border border-dashed border-gray-800 rounded-lg">
                {status === "running"
                  ? "Generating…"
                  : "Tailored resume will appear here."}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
