<!-- header:start -->
<div align="center">

<img src="./assets/banner.svg" alt="Chainscope" width="100%">

<a href="#-quick-start"><img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=20&pause=1000&color=ff2a6d&center=true&vCenter=true&width=640&lines=See+inside+every+AI+agent+decision;Interactive+traces+with+zero+cloud;Prompts%2C+tools%2C+tokens+in+one+view" alt="See inside every AI agent decision · Interactive traces with zero cloud · Prompts, tools, tokens in one view"></a>

<a href="LICENSE"><img src="https://img.shields.io/github/license/ajendras/chainscope?style=for-the-badge&color=0a0a0a" alt="License"></a>
<img src="https://img.shields.io/badge/TypeScript-0a0a0a?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
<a href="https://github.com/ajendras/chainscope/stargazers"><img src="https://img.shields.io/github/stars/ajendras/chainscope?style=for-the-badge&logo=github&color=ff2a6d" alt="Stars"></a>
<a href="https://github.com/ajendras/chainscope/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/ajendras/chainscope/ci.yml?style=for-the-badge&label=CI" alt="CI"></a>
<img src="https://img.shields.io/github/last-commit/ajendras/chainscope?style=for-the-badge&color=0a0a0a" alt="Last commit">
<a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-22c55e?style=for-the-badge" alt="PRs welcome"></a>

**Local web UI to visualize, search and step through LLM agent execution traces with prompt inspection and analytics**

[✨ Features](#-features) • [⚡ Quick start](#-quick-start) • [🧰 Usage](#-usage) • [🧩 Architecture](#-architecture) • [📍 Roadmap](#-roadmap) • [🤝 Contributing](#-contributing)

</div>
<!-- header:end -->

## ✨ Why Chainscope?

AI agents produce deeply nested execution traces that are nearly impossible to debug in raw terminal logs or opaque cloud dashboards. Chainscope fills the gap with a fully local, high-contrast web UI purpose-built for developers and AI researchers who need to instantly explore prompts, tool calls, latency and outcomes without ever sending sensitive data off-device.

- **Zero telemetry** — everything runs on your machine using a standalone Next.js server
- **Instant full-text search** — filters the entire recursive tree across prompts, outputs, metadata and tool args
- **Monaco-powered inspection** — exact prompt templates, rendered variables, responses and token counts
- **Framework support** — `parseTrace` and `inferFramework` handle LangChain, CrewAI and AutoGen logs out of the box

## 🎬 Demo

<p align="center"><img src="./assets/demo.svg" alt="Chainscope demo" width="760"></p>

## 🚀 Features

<table>
<tr>
<td width="33%">
🌳 <b>Trace Tree</b><br>
Interactive recursive tree of <code>AgentStep</code> nodes with expand/collapse and status badges
</td>
<td width="33%">
📝 <b>Prompt Viewer</b><br>
Monaco Editor inspector showing exact prompt, variables, rendered output and token counts
</td>
<td width="33%">
🔧 <b>Tool Cards</b><br>
Detailed view of every <code>ToolCall</code> with args, output, latency and error traces
</td>
</tr>
<tr>
<td>
🔍 <b>Full-text Search</b><br>
Live filtering across all content, metadata and LLM outputs via <code>setSearch</code>
</td>
<td>
📊 <b>Metrics Panel</b><br>
Live token usage, cost estimate, <code>findBottlenecks</code> and success heatmap
</td>
<td>
📤 <b>Report Export</b><br>
Generates clean Markdown or HTML summaries via <code>generateSummary(trace)</code>
</td>
</tr>
<tr>
<td>
🔌 <b>CLI + Server</b><br>
One-command <code>serve</code>, <code>summary</code> and <code>convert</code> with local Next.js backend
</td>
<td>
🧩 <b>Framework Agnostic</b><br>
<code>inferFramework</code> + <code>parseTrace</code> normalise LangChain, CrewAI and AutoGen traces
</td>
<td>
⚡ <b>Zustand Store</b><br>
Reactive state with <code>loadTrace</code>, <code>selectStep</code> and <code>searchTerm</code>
</td>
</tr>
</table>

## 📦 Installation

Requires Node.js >= 18.17.0.

```bash
npm install -g chainscope
```

The CLI binary (`chainscope`) is automatically installed from the `bin` field in `package.json`.

## ⚡ Quick start

```bash
chainscope serve examples/demo-trace.json
```

Open http://localhost:4321, click **LOAD DEMO** or drop a trace JSON. The UI automatically calls `parseTrace`, loads the `Trace` into `useTraceStore`, selects the first step and renders the recursive `TraceTree`.

## 🧰 Usage

**Generate a Markdown analytics report from the command line:**

```bash
chainscope summary trace.json --output report.md
```

**Normalise a raw framework trace to canonical format:**

```bash
chainscope convert raw-crewai.json --format json > normalized.json
```

**Start the UI with a preloaded trace (port 4321):**

```bash
chainscope serve path/to/trace.json
```

**Use the library directly in a script:**

```ts
import { parseTrace, generateSummary } from 'chainscope';
import fs from 'fs';

const raw = JSON.parse(fs.readFileSync('trace.json', 'utf-8'));
const trace = parseTrace(raw);           // validates + normalises
const report = generateSummary(trace);   // returns SummaryReport with markdown

console.log(report.markdown);
console.log('Bottlenecks:', report.bottlenecks);
```

<details><summary>Advanced: custom analytics pipeline</summary>

```ts
import { parseTrace, calculateTokenUsage, findBottlenecks } from 'chainscope';

const trace = parseTrace(json);
const tokens = calculateTokenUsage(trace.steps);
const bottlenecks = findBottlenecks(trace);

console.log('Total tokens:', tokens.total);
console.log('Slow steps:', bottlenecks.map(s => `${s.title} (${s.latencyMs}ms)`));
```
</details>

## 🔧 Configuration

<table>
<tr>
<th>Option</th>
<th>Default</th>
<th>Description</th>
</tr>
<tr>
<td><code>--port</code> / <code>-p</code></td>
<td><code>4321</code></td>
<td>Port used by the <code>serve</code> command (passed to Next.js)</td>
</tr>
<tr>
<td><code>--output</code> / <code>-o</code></td>
<td><em>stdout</em></td>
<td>File to write the Markdown report when using <code>summary</code></td>
</tr>
<tr>
<td><code>--format</code></td>
<td><code>json</code></td>
<td>Output format for the <code>convert</code> command</td>
</tr>
</table>

## 🧩 Architecture

```mermaid
flowchart TD
    CLI[cli.ts] -->|summary / convert / serve| Parser[src/lib/parser.ts]
    Parser -->|parseTrace / inferFramework / validate| Trace[Trace + AgentStep[]]
    Trace --> Analyzer[src/lib/analyzer.ts]
    Analyzer -->|calculateTokenUsage<br/>findBottlenecks<br/>generateSummary| Report[SummaryReport]
    CLI -->|serve| Next[Next.js server on :4321]
    Next --> Store[src/store/traceStore.ts]
    Store -->|loadTrace / selectStep / setSearch| UI[page.tsx]
    UI --> TraceTree[TraceTree.tsx<br/>(recursive)]
    TraceTree --> DetailPanel[DetailPanel.tsx]
    DetailPanel --> PromptViewer[PromptViewer.tsx<br/>(Monaco)]
    DetailPanel --> ToolCard[ToolCard rendering]
    globals.css & tailwind.config.ts --> Style[Bold monochrome UI]
```

`parseTrace` normalises incoming JSON into a recursive `Trace` tree. The Zustand store drives the reactive UI; selecting a node renders either `PromptViewer` (for LLM steps) or a tool inspector. All analytics (`generateSummary`, `findBottlenecks`) operate on the normalised tree and are also exposed to the CLI.

## 📁 Project structure

```text
.
├── package.json                 # Next.js 15, Tailwind, Zustand, Monaco, commander bin, Vitest
├── next.config.ts               # standalone output + Monaco worker handling
├── tailwind.config.ts           # strict monochrome palette (#0a0a0a, #ff2a6d)
├── src/
│   ├── app/
│   │   ├── globals.css          # high-contrast mono styles, custom scrollbar, .trace-node
│   │   └── page.tsx             # main dashboard with sidebar, TraceTree and DetailPanel
│   ├── components/
│   │   ├── TraceTree.tsx        # recursive AgentStep renderer, search filtering
│   │   ├── DetailPanel.tsx      # renders PromptViewer or ToolCard + copy buttons
│   │   └── PromptViewer.tsx     # Monaco editors for template/variables/response
│   ├── lib/
│   │   ├── parser.ts            # parseTrace, inferFramework, validate, Trace/AgentStep types
│   │   └── analyzer.ts          # generateSummary, calculateTokenUsage, findBottlenecks
│   ├── store/
│   │   └── traceStore.ts        # Zustand store with currentTrace, selectedStep, searchTerm
│   └── cli.ts                   # Commander commands: serve, summary, convert
├── tests/
│   └── parser.test.ts           # Vitest suite for parser, framework inference and edge cases
├── examples/
│   └── demo-trace.json          # 31-step CrewAI trace used by tests and demo
└── public/
    └── current-trace.json       # optional pre-load target written by CLI
```

## 🧪 Testing

```bash
npm test
```

Runs the Vitest suite in `tests/parser.test.ts`. Covers `parseTrace` on LangChain/CrewAI/AutoGen samples, nested agents, error cases, `inferFramework` accuracy and `validate(trace)`.

## 📍 Roadmap
<!-- roadmap:start -->
- [x] **v0.1.0** — first release: Trace Tree, Prompt Viewer, Tool Cards, Full-text Search
- [ ] Add first-class LangGraph snapshot import support
- [ ] Implement side-by-side trace diffing UI
- [ ] Live WebSocket streaming from running agents
- [ ] Plugin API for custom step visualizers
- [ ] Keyboard-driven navigation (j/k, vim bindings)
- [ ] Automatic root-cause suggestions via local LLM
- [ ] Export trace replay as animated SVG timeline
- [ ] Support for 500+ step traces with virtual scrolling
- [ ] PWA install for desktop offline use
- [ ] Community trace gallery with one-click import
- [ ] Token pricing database for 20+ model providers
- [ ] Export to LangSmith-compatible format

> 🤖 This roadmap is worked through continuously — ideas and PRs welcome!
<!-- roadmap:end -->

## 🤝 Contributing

We welcome contributions! Please read [CONTRIBUTING.md](https://github.com/ajendras/chainscope/blob/main/CONTRIBUTING.md) and follow our [CODE_OF_CONDUCT.md](https://github.com/ajendras/chainscope/blob/main/CODE_OF_CONDUCT.md).

Good first issues include new framework parsers, additional analytics visualisations, and improvements to the Monaco theme. Open a PR — every merged PR gets a shout-out in the next release.

## 📄 License

MIT © Chainscope Team — see [LICENSE](https://github.com/ajendras/chainscope/blob/main/LICENSE).

<!-- footer:start -->
<div align="center">

### ⭐ Star history

<a href="https://star-history.com/#ajendras/chainscope&Date"><img src="https://api.star-history.com/svg?repos=ajendras/chainscope&type=Date" alt="Star history" width="600"></a>

If **Chainscope** saves you time, a ⭐ helps others find it.

Made with ❤️ by [Ajendra](https://ajendra.info)

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0a0a0a,100:ff2a6d&height=120&section=footer" width="100%" alt="">

</div>
<!-- footer:end -->
