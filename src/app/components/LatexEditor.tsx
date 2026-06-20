"use client";

import dynamic from "next/dynamic";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="h-full bg-[#1e1e1e] border border-gray-700 rounded-lg flex items-center justify-center text-gray-500 text-xs">
      Loading editor…
    </div>
  ),
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function registerLatexLanguage(monaco: any) {
  if (monaco.languages.getLanguages().some((l: { id: string }) => l.id === "latex-resume")) {
    return;
  }
  monaco.languages.register({ id: "latex-resume" });
  monaco.languages.setMonarchTokensProvider("latex-resume", {
    tokenizer: {
      root: [
        [/%.*$/, "comment"],
        [/\\[a-zA-Z@*]+/, "keyword"],
        [/[{}]/, "delimiter.curly"],
        [/[[\]]/, "delimiter.square"],
        [/\$\$[\s\S]*?\$\$/, "string"],
        [/\$[^$\n]*\$/, "string"],
        [/[0-9]+/, "number"],
      ],
    },
  });
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  height?: string;
  className?: string;
}

export function LatexEditor({ value, onChange, height = "100%", className }: Props) {
  return (
    <div
      className={`border border-gray-700 rounded-lg overflow-hidden ${className ?? ""}`}
      style={{ height }}
    >
      <MonacoEditor
        height="100%"
        language="latex-resume"
        value={value}
        onChange={(v) => onChange(v ?? "")}
        theme="vs-dark"
        beforeMount={registerLatexLanguage}
        options={{
          minimap: { enabled: false },
          fontSize: 12,
          fontFamily: "Menlo, Monaco, Consolas, 'Courier New', monospace",
          wordWrap: "on",
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          padding: { top: 8, bottom: 8 },
          renderLineHighlight: "gutter",
          overviewRulerBorder: false,
          hideCursorInOverviewRuler: true,
          scrollbar: {
            verticalScrollbarSize: 6,
            horizontalScrollbarSize: 6,
          },
        }}
      />
    </div>
  );
}
