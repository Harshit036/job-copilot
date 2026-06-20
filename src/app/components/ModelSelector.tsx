"use client";

import type { ModelConfig } from "@/lib/llm-client";

const OLLAMA_MODELS = [
  "llama3", "llama3.1", "llama3.2",
  "mistral", "mistral-nemo",
  "gemma3", "gemma2",
  "phi4", "qwen2.5", "deepseek-r1",
];

const CLAUDE_MODELS = [
  "claude-opus-4-8",
  "claude-sonnet-4-6",
  "claude-haiku-4-5",
];

const OPENAI_MODELS = [
  "gpt-4o",
  "gpt-4-turbo",
  "gpt-4",
  "gpt-3.5-turbo",
];

const PROVIDER_LABELS: Record<ModelConfig["provider"], string> = {
  ollama: "Ollama",
  claude: "Claude",
  openai: "OpenAI",
};

interface Props {
  value: ModelConfig;
  onChange: (config: ModelConfig) => void;
}

export function ModelSelector({ value, onChange }: Props) {
  const { provider, model, apiKey, baseUrl } = value;

  function setProvider(p: ModelConfig["provider"]) {
    const defaults: Record<ModelConfig["provider"], Partial<ModelConfig>> = {
      ollama: { model: "llama3", baseUrl: "http://localhost:11434", apiKey: "" },
      claude: { model: "claude-opus-4-8", apiKey: value.apiKey ?? "", baseUrl: "" },
      openai: { model: "gpt-4o", apiKey: value.apiKey ?? "", baseUrl: "" },
    };
    onChange({ ...value, ...defaults[p], provider: p });
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Provider tabs */}
      <div className="flex gap-0.5 bg-gray-900 border border-gray-700 rounded-lg p-0.5">
        {(["ollama", "claude", "openai"] as ModelConfig["provider"][]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setProvider(p)}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              provider === p
                ? "bg-blue-600 text-white"
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            {PROVIDER_LABELS[p]}
          </button>
        ))}
      </div>

      {/* Model dropdown — for Ollama shows predefined list; custom field overrides */}
      {provider !== "ollama" || OLLAMA_MODELS.includes(model) ? (
        <select
          value={OLLAMA_MODELS.includes(model) || provider !== "ollama" ? model : ""}
          onChange={(e) => onChange({ ...value, model: e.target.value })}
          className="bg-gray-900 border border-gray-700 rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[180px]"
        >
          {(provider === "ollama"
            ? OLLAMA_MODELS
            : provider === "claude"
            ? CLAUDE_MODELS
            : OPENAI_MODELS
          ).map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      ) : null}

      {/* Custom model input for Ollama */}
      {provider === "ollama" && (
        <>
          <input
            type="text"
            placeholder="custom model…"
            value={OLLAMA_MODELS.includes(model) ? "" : model}
            onChange={(e) => {
              const v = e.target.value.trim();
              onChange({ ...value, model: v || OLLAMA_MODELS[0] });
            }}
            className="bg-gray-900 border border-gray-700 rounded-md px-2 py-1 text-xs w-28 focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder-gray-600"
          />
          <input
            type="text"
            placeholder="http://localhost:11434"
            value={baseUrl ?? ""}
            onChange={(e) => onChange({ ...value, baseUrl: e.target.value })}
            className="bg-gray-900 border border-gray-700 rounded-md px-2 py-1 text-xs w-44 focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder-gray-600"
          />
        </>
      )}

      {/* API key for Claude / OpenAI */}
      {(provider === "claude" || provider === "openai") && (
        <input
          type="password"
          placeholder={provider === "claude" ? "sk-ant-…" : "sk-…"}
          value={apiKey ?? ""}
          onChange={(e) => onChange({ ...value, apiKey: e.target.value })}
          className="bg-gray-900 border border-gray-700 rounded-md px-2 py-1 text-xs w-52 focus:outline-none focus:ring-1 focus:ring-blue-500 placeholder-gray-600"
        />
      )}
    </div>
  );
}
