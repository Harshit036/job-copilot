# Job Assist — Resume Tailor

A locally-run AI portal that rewrites your LaTeX resume to align with a job description. Supports **Ollama** (free, local), **Claude API**, and **OpenAI** as LLM backends.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss)
![Ollama](https://img.shields.io/badge/Ollama-local-green)
![Claude](https://img.shields.io/badge/Claude-API-orange)
![OpenAI](https://img.shields.io/badge/OpenAI-API-412991)

---

## Features

- **Paste → Tailor → Download** — paste a job description and your `.tex` file, get a tailored resume back
- **LaTeX-safe rewriting** — the AI only changes text content, never LaTeX commands or structure
- **Multi-LLM backend** — Ollama (local), Claude API, or OpenAI — switchable from the header
- **Smart strategy routing** — 4-agent orchestrated pipeline for Ollama; single-prompt for Claude/OpenAI
- **Monaco Editor** — full LaTeX syntax highlighting for the resume input
- **Keyword Coverage** — after each run, see which JD keywords made it into the tailored resume
- **Live Chain of Thought** — watch all agents work in real time with streamed token output
- **PDF Preview** — compile to PDF directly in the app (requires `pdflatex`)
- **Copy / Download** — copy the LaTeX code or download the `.tex` / `.pdf`

---

## How it works

### Strategy routing

| Provider | Strategy | Why |
|---|---|---|
| **Ollama** (local models) | 4-agent orchestrated pipeline | Small models need focused, structured tasks |
| **Claude / OpenAI** | Single-prompt | Capable models handle the full resume in one shot |

### The 4-agent pipeline (Ollama)

```
Job Description + LaTeX Resume
          │
          ▼
┌─────────────────────────────────────┐
│  1. JD Analyzer                     │  Extracts role, required skills,
│                                     │  keywords, tone from the JD
├─────────────────────────────────────┤
│  2. Resume Parser (code-only)       │  Splits the .tex file into preamble,
│                                     │  header, and named sections
├─────────────────────────────────────┤
│  3. Section Rewriter  ← loops       │  Rewrites each section's text to
│     ├─ rewrites: Experience,        │  match the JD signals. Validates
│     │            Skills, Projects   │  LaTeX structure after each rewrite.
│     └─ skips:    Education,         │  Falls back to original if invalid.
│                  References, etc.   │
├─────────────────────────────────────┤
│  4. Assembler (code-only)           │  Stitches rewritten sections back
│                                     │  into the original LaTeX skeleton
└─────────────────────────────────────┘
          │
          ▼
     Tailored .tex  →  Keyword Coverage  →  PDF Preview  →  Download
```

---

## UI Layout

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  Job Assist — Resume Tailor          [Ollama][Claude][OpenAI]  model  key  │
├───────────────┬─────────────────────┬───────────────────────────────────────┤
│  Job Desc     │  Chain of Thought   │  Keyword Coverage (matched/missing)   │
│  [textarea]   │                     │                                       │
│               │  ● JD Analyzer      │  Resume Output                        │
│  LaTeX Resume │    streaming...     │  [PDF Preview]                        │
│  [Monaco]     │  ● Resume Parser    │  [LaTeX Code]                         │
│               │    4 sections found │                                       │
│               │  ● Section Rewriter │  [Compile PDF]  [Download PDF]        │
│  [Tailor btn] │    Experience...    │  [Copy LaTeX]   [Download .tex]       │
│               │  ● Assembler        │                                       │
│               │    Done ✓           │                                       │
└───────────────┴─────────────────────┴───────────────────────────────────────┘
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- One of:
  - [Ollama](https://ollama.ai) installed and running (free, local)
  - A Claude API key from [console.anthropic.com](https://console.anthropic.com)
  - An OpenAI API key from [platform.openai.com](https://platform.openai.com)
- *(Optional)* MacTeX or TeX Live for in-app PDF compilation

### Setup

```bash
# 1. Install dependencies
npm install

# 2a. Ollama — start the server and pull a model
ollama serve
ollama pull llama3   # first time only

# 2b. Claude / OpenAI — no local server needed; enter your API key in the UI

# 3. Start the app
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### PDF compilation (optional)

To compile PDF directly in the app, install pdflatex:

```bash
# macOS
brew install --cask mactex-no-gui

# Ubuntu / Debian
sudo apt-get install texlive-latex-base texlive-fonts-recommended
```

If pdflatex is not installed, download the `.tex` file and compile it in [Overleaf](https://overleaf.com).

---

## Project Structure

```
src/
├── lib/
│   ├── agents/
│   │   ├── types.ts            # Agent interface, pipeline events, ModelConfig, KeywordCoverage
│   │   ├── jd-analyzer.ts      # Extracts signals from job description
│   │   ├── resume-parser.ts    # Splits LaTeX into sections (code-only)
│   │   ├── section-rewriter.ts # Rewrites section text via LLM
│   │   └── assembler.ts        # Stitches sections back (code-only)
│   ├── strategies/
│   │   └── single-prompt.ts    # Single-prompt strategy for Claude / OpenAI
│   ├── llm-client.ts           # Unified streaming client (Ollama / Claude / OpenAI)
│   ├── ollama.ts               # Ollama NDJSON streaming (used by llm-client)
│   ├── latex-utils.ts          # LaTeX parse / assemble / validate
│   └── orchestrator.ts         # 4-agent pipeline runner + keyword coverage
└── app/
    ├── api/
    │   ├── tailor/route.ts     # SSE endpoint — routes to pipeline or single-prompt
    │   └── compile/route.ts    # Compiles LaTeX → PDF via pdflatex
    ├── components/
    │   ├── ModelSelector.tsx   # Provider tabs + model dropdown + API key field
    │   ├── LatexEditor.tsx     # Monaco editor with LaTeX syntax highlighting
    │   ├── ChainOfThought.tsx  # Live agent activity log
    │   └── ResumeOutput.tsx    # PDF preview + LaTeX tab + download
    └── page.tsx                # 3-panel main UI
```

---

## LLM Backends

### Ollama (default)

Any chat model pulled via `ollama pull` works. Tested with:

| Model | Notes |
|---|---|
| `llama3` / `llama3.1` / `llama3.2` | Good balance of speed and quality |
| `mistral` / `mistral-nemo` | Fast, good instruction following |
| `gemma3` / `gemma2` | Lightweight, works on low-RAM machines |
| `phi4` | Great quality for a small model |
| `qwen2.5` | Strong multilingual support |
| `deepseek-r1` | Best reasoning, slower |

Type any custom model name (e.g. `llama3.2:3b`) directly in the UI.

### Claude API

Select `Claude` in the header, pick a model, and paste your API key.

| Model | Notes |
|---|---|
| `claude-opus-4-8` | Best quality (default) |
| `claude-sonnet-4-6` | Faster, still excellent |
| `claude-haiku-4-5` | Fastest, lightweight tasks |

### OpenAI API

Select `OpenAI` in the header, pick a model, and paste your API key.

| Model | Notes |
|---|---|
| `gpt-4o` | Best quality (default) |
| `gpt-4-turbo` | Fast GPT-4 |
| `gpt-3.5-turbo` | Budget option |

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Default Ollama server URL (overridable in UI) |

Create a `.env.local` file to override:

```env
OLLAMA_BASE_URL=http://localhost:11434
```

API keys for Claude and OpenAI are entered in the UI and sent to the local Next.js server only — they are never stored to disk.

---

## Tech Stack

- **[Next.js 16](https://nextjs.org)** — App Router, Route Handlers, SSE streaming
- **[TypeScript 5](https://www.typescriptlang.org)**
- **[Tailwind CSS 4](https://tailwindcss.com)**
- **[Monaco Editor](https://microsoft.github.io/monaco-editor/)** — VS Code's editor in the browser, with custom LaTeX tokenizer
- **[Ollama](https://ollama.ai)** — local LLM inference
- **[@anthropic-ai/sdk](https://github.com/anthropics/anthropic-sdk-typescript)** — Claude API with adaptive thinking + streaming
- **[openai](https://github.com/openai/openai-node)** — OpenAI API with streaming

---

## Roadmap

- [ ] Diff view — highlight what changed between original and tailored resume
- [ ] Section-level controls — choose which sections to rewrite before running
- [ ] History — save and compare multiple tailored versions
- [ ] Cover letter generation from the same JD signals
