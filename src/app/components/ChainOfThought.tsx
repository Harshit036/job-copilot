"use client";

import { useEffect, useRef } from "react";
import type { PipelineEvent } from "@/lib/agents/types";

interface Props {
  events: PipelineEvent[];
  running: boolean;
}

const AGENT_COLORS: Record<string, string> = {
  "jd-analyzer": "bg-purple-600",
  "resume-parser": "bg-blue-600",
  "section-rewriter": "bg-amber-600",
  assembler: "bg-green-600",
};

function agentBadge(agentId: string, name: string) {
  const color = AGENT_COLORS[agentId] ?? "bg-gray-600";
  return (
    <span
      className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${color} text-white mr-2`}
    >
      {name}
    </span>
  );
}

export function ChainOfThought({ events, running }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [events]);

  if (events.length === 0 && !running) {
    return (
      <div className="flex items-center justify-center h-full text-gray-600 text-sm">
        Chain of thought will appear here once you start.
      </div>
    );
  }

  // Group consecutive agent_token events under their agent
  interface Block {
    kind: "start" | "tokens" | "complete" | "loop" | "info";
    agentId?: string;
    agentName?: string;
    description?: string;
    tokens?: string;
    summary?: string;
    label?: string;
    current?: number;
    total?: number;
  }

  const blocks: Block[] = [];

  for (const ev of events) {
    if (ev.type === "pipeline_start") {
      blocks.push({ kind: "info", label: `Pipeline started (${ev.totalSteps} steps)` });
    } else if (ev.type === "agent_start") {
      blocks.push({
        kind: "start",
        agentId: ev.agentId,
        agentName: ev.agentName,
        description: ev.description,
        tokens: "",
      });
    } else if (ev.type === "agent_token") {
      const last = blocks[blocks.length - 1];
      if (last?.kind === "start" && last.agentId === ev.agentId) {
        blocks[blocks.length - 1] = { ...last, tokens: (last.tokens ?? "") + ev.token };
      } else {
        // orphan token (shouldn't happen but be safe)
        blocks.push({ kind: "tokens", agentId: ev.agentId, tokens: ev.token });
      }
    } else if (ev.type === "agent_complete") {
      blocks.push({
        kind: "complete",
        agentId: ev.agentId,
        summary: ev.summary,
      });
    } else if (ev.type === "loop_step") {
      blocks.push({
        kind: "loop",
        current: ev.current,
        total: ev.total,
        label: ev.label,
      });
    } else if (ev.type === "pipeline_complete") {
      blocks.push({ kind: "info", label: "Pipeline complete — resume ready." });
    } else if (ev.type === "error") {
      blocks.push({ kind: "info", label: `Error: ${(ev as {type:"error";message:string}).message}` });
    }
  }

  return (
    <div className="flex flex-col gap-2 overflow-auto h-full pr-1">
      {blocks.map((block, i) => {
        if (block.kind === "info") {
          return (
            <div key={i} className="text-xs text-gray-500 italic px-1">
              {block.label}
            </div>
          );
        }

        if (block.kind === "loop") {
          return (
            <div key={i} className="flex items-center gap-2 text-xs text-gray-400 px-1">
              <div className="flex-1 bg-gray-800 rounded-full h-1">
                <div
                  className="bg-amber-500 h-1 rounded-full transition-all"
                  style={{ width: `${((block.current ?? 1) / (block.total ?? 1)) * 100}%` }}
                />
              </div>
              <span>
                Section {block.current}/{block.total}: <span className="text-gray-300">{block.label}</span>
              </span>
            </div>
          );
        }

        if (block.kind === "complete") {
          const color = AGENT_COLORS[block.agentId ?? ""] ?? "bg-gray-600";
          return (
            <div key={i} className="flex items-center gap-2 text-xs text-gray-400 px-1">
              <span className={`w-2 h-2 rounded-full ${color} flex-shrink-0`} />
              <span className="text-green-400">✓</span>
              <span>{block.summary}</span>
            </div>
          );
        }

        if (block.kind === "start" || block.kind === "tokens") {
          return (
            <div key={i} className="rounded-lg bg-gray-900 border border-gray-800 overflow-hidden">
              <div className="flex items-center gap-1 px-3 py-2 border-b border-gray-800 bg-gray-950">
                {agentBadge(block.agentId ?? "", block.agentName ?? block.agentId ?? "")}
                <span className="text-xs text-gray-400">{block.description}</span>
              </div>
              {block.tokens && (
                <pre className="px-3 py-2 text-xs font-mono text-gray-300 whitespace-pre-wrap max-h-48 overflow-auto">
                  {block.tokens}
                </pre>
              )}
            </div>
          );
        }

        return null;
      })}

      {running && (
        <div className="flex items-center gap-2 text-xs text-gray-500 px-1">
          <span className="animate-pulse">●</span> Processing…
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
