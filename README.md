# Job Assist — Resume Tailor

A locally-run AI portal that rewrites your LaTeX resume to align with a job description. Powered by [Ollama](https://ollama.ai) (free, runs on your machine — your data never leaves).

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss)
![Ollama](https://img.shields.io/badge/Ollama-local-green)

---

## Features

- **Paste → Tailor → Download** — paste a job description and your `.tex` file, get a tailored resume back
- **LaTeX-safe rewriting** — the AI only changes text content, never LaTeX commands or structure (validated after every section)
- **Live Chain of Thought** — watch all 4 agents work in real time with streamed token output
- **PDF Preview** — compile to PDF directly in the app (requires `pdflatex`)
- **Copy / Download** — copy the LaTeX code or download the `.tex` / `.pdf`
- **Fully local** — no API keys, no cloud, no data sent anywhere

---

## How it works

The pipeline runs 4 agents in sequence:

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
     Tailored .tex  →  PDF Preview  →  Download
```

### Why this approach is better than a single prompt

| Single-prompt approach | This pipeline |
|---|---|
| Entire resume + JD in one context | Each agent gets a small, focused input |
| Model often corrupts LaTeX syntax | AI never sees or changes LaTeX structure |
| No recovery when output is wrong | Validation + retry + fallback per section |
| Black box | Live chain of thought for every step |

---

## UI Layout

```
┌───────────────┬─────────────────────┬─────────────────────┐
│  Inputs       │  Chain of Thought   │  Resume Output      │
│               │                     │                     │
│  Job Desc     │  ● JD Analyzer      │  [PDF Preview]      │
│  [textarea]   │    streaming...     │  [LaTeX Code]       │
│               │  ● Resume Parser    │                     │
│  LaTeX Resume │    4 sections found │  [Compile PDF]      │
│  [textarea]   │  ● Section Rewriter │  [Download PDF]     │
│               │    Experience...    │  [Copy LaTeX]       │
│  Model picker │  ● Assembler        │  [Download .tex]    │
│               │    Done ✓           │                     │
│  [Tailor btn] │                     │                     │
└───────────────┴─────────────────────┴─────────────────────┘
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- [Ollama](https://ollama.ai) installed and running
- A pulled Ollama model (e.g. `llama3`, `mistral`, `gemma3`)
- *(Optional)* MacTeX or TeX Live for in-app PDF compilation

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Start Ollama (in a separate terminal)
ollama serve

# 3. Pull a model (first time only)
ollama pull llama3

# 4. Start the dev server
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

If pdflatex is not installed, you can still download the `.tex` file and compile it in [Overleaf](https://overleaf.com).

---

## Project Structure

```
src/
├── lib/
│   ├── agents/
│   │   ├── types.ts            # Agent interface + all event/domain types
│   │   ├── jd-analyzer.ts      # Extracts signals from job description
│   │   ├── resume-parser.ts    # Splits LaTeX into sections (code-only)
│   │   ├── section-rewriter.ts # Rewrites section text via LLM
│   │   └── assembler.ts        # Stitches sections back (code-only)
│   ├── ollama.ts               # Ollama streaming client
│   ├── latex-utils.ts          # LaTeX parse / assemble / validate
│   └── orchestrator.ts         # Pipeline runner — wires agents together
└── app/
    ├── api/
    │   ├── tailor/route.ts     # SSE endpoint — streams pipeline events
    │   └── compile/route.ts    # Compiles LaTeX → PDF via pdflatex
    ├── components/
    │   ├── ChainOfThought.tsx  # Live agent activity log
    │   └── ResumeOutput.tsx    # PDF preview + LaTeX tab + download
    └── page.tsx                # 3-panel main UI
```

### Adding a new agent

1. Create `src/lib/agents/my-agent.ts` implementing `Agent<TInput, TOutput>`
2. Add it to `src/lib/orchestrator.ts` at the right step in the pipeline
3. Emit `agent_start` / `agent_token` / `agent_complete` events — the UI handles them automatically

---

## Supported Ollama Models

Any chat model pulled via Ollama works. Tested with:

| Model | Notes |
|---|---|
| `llama3` / `llama3.1` / `llama3.2` | Good balance of speed and quality |
| `mistral` / `mistral-nemo` | Fast, good instruction following |
| `gemma3` / `gemma2` | Lightweight, works on low-RAM machines |
| `phi4` | Great quality for a small model |
| `qwen2.5` | Strong multilingual support |
| `deepseek-r1` | Best reasoning, slower |

You can also type any custom model name (e.g. `llama3.2:3b`) directly in the UI.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama server URL |

Create a `.env.local` file to override:

```env
OLLAMA_BASE_URL=http://localhost:11434
```

---

## Tech Stack

- **[Next.js 16](https://nextjs.org)** — App Router, Route Handlers, SSE streaming
- **[TypeScript 5](https://www.typescriptlang.org)**
- **[Tailwind CSS 4](https://tailwindcss.com)**
- **[Ollama](https://ollama.ai)** — local LLM inference

---

## Roadmap

- [ ] Diff view — highlight what changed between original and tailored resume
- [ ] Section-level controls — choose which sections to rewrite before running
- [ ] History — save and compare multiple tailored versions
- [ ] Claude / OpenAI backend option alongside Ollama
- [ ] Cover letter generation from the same JD signals
