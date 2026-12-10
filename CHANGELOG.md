# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-04

### Added

- Trace Tree — Interactive recursive tree of AgentStep nodes with expand, collapse and status badges
- Prompt Viewer — Monaco-based inspector showing exact prompt, variables, response and token counts
- Tool Cards — Detailed view of every tool call with args, output, latency and error traces
- Full-text Search — Instantly filters the tree across all content, metadata and LLM outputs
- Metrics Panel — Live token usage, cost estimate, bottleneck detection and success heatmap
- Report Export — Generates clean Markdown or HTML summaries via generateSummary(trace)
- Framework Support — Parses LangChain, CrewAI and AutoGen logs out of the box via inferFramework
- CLI + Server — One-command convert, serve and summary with local Next.js backend
