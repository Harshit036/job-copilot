"use client";

import { useState, useRef } from "react";
import type { PipelineEvent } from "@/lib/agents/types";
import { ChainOfThought } from "./components/ChainOfThought";
import { ResumeOutput } from "./components/ResumeOutput";

const MODELS = [
  "llama3",
  "llama3.1",
  "llama3.2",
  "mistral",
  "mistral-nemo",
  "gemma3",
  "gemma2",
  "phi4",
  "qwen2.5",
  "deepseek-r1",
];

type Status = "idle" | "running" | "done" | "error";

export default function Home() {
  const [jobDescription, setJobDescription] = useState("");
  const [latexResume, setLatexResume] = useState("");
  const [model, setModel] = useState("llama3");
  const [customModel, setCustomModel] = useState("");

  const [status, setStatus] = useState<Status>("idle");
  const [events, setEvents] = useState<PipelineEvent[]>([]);
  const [finalLatex, setFinalLatex] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const activeModel = customModel.trim() || model;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEvents([]);
    setFinalLatex("");
    setErrorMsg("");
    setStatus("running");

    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobDescription,
          latexResume,
          model: activeModel,
        }),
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

        // SSE: split on double-newline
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
      if (err instanceof Error && err.name !== "AbortError") {
        setErrorMsg(err.message);
        setStatus("error");
      } else if (err instanceof Error && err.name === "AbortError") {
        setStatus("idle");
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
      <header className="flex-shrink-0 border-b border-gray-800 px-6 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            Job Assist{" "}
            <span className="text-gray-500 font-normal text-base">— Resume Tailor</span>
          </h1>
          <p className="text-xs text-gray-500">
            4-agent pipeline · LaTeX-safe · local Ollama
          </p>
        </div>

        {/* Model selector */}
        <div className="flex items-center gap-3">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {MODELS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Custom model…"
            value={customModel}
            onChange={(e) => setCustomModel(e.target.value)}
            className="bg-gray-900 border border-gray-700 rounded-md px-2 py-1.5 text-sm w-36 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <span className="text-xs text-gray-600">
            <span className="text-gray-400 font-mono">{activeModel}</span>
          </span>
        </div>
      </header>

      {/* ── Body: 3-column layout ────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 divide-x divide-gray-800">

        {/* Left panel — Inputs */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 w-80 flex-shrink-0 p-4 overflow-auto"
        >
          <div className="flex flex-col gap-1.5 flex-1">
            <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">
              Job Description
            </label>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full job description here…"
              required
              className="flex-1 min-h-48 bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-600"
            />
          </div>

          <div className="flex flex-col gap-1.5 flex-1">
            <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">
              LaTeX Resume (.tex)
            </label>
            <textarea
              value={latexResume}
              onChange={(e) => setLatexResume(e.target.value)}
              placeholder={"\\documentclass{article}\n% Paste your .tex file here…"}
              required
              className="flex-1 min-h-48 bg-gray-900 border border-gray-700 rounded-lg p-3 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-gray-600"
            />
          </div>

          <div className="flex gap-2">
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
            <div className="rounded-lg bg-red-950 border border-red-800 p-3 text-xs text-red-300">
              {errorMsg.includes("ECONNREFUSED") || errorMsg.includes("fetch") ? (
                <>
                  <p className="font-semibold">Cannot reach Ollama</p>
                  <p className="mt-1 text-red-400">Run: <code className="font-mono">ollama serve</code></p>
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
        <div className="flex flex-col flex-1 min-w-0 p-4 min-h-0">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3 flex-shrink-0">
            Resume Output
          </h2>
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
