<div align="center">

# Blackout

**A standalone desktop AI agent for authorized security testing — Windows-first, with native Kali Linux support.**

![Status](https://img.shields.io/badge/status-active%20development-orange?style=for-the-badge)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Kali%20Linux-557C94?style=for-the-badge)
![License](https://img.shields.io/badge/use-authorized%20testing%20only-red?style=for-the-badge)

[Overview](#overview) ·
[Features](#features) ·
[Status](#status) ·
[Getting started](#getting-started) ·
[Architecture](#architecture) ·
[Ethical use](#ethical-use)

</div>

---

## Overview

Blackout is a real, standalone desktop application (Electron — its own window, not a browser tab
or a website in a frame) that pairs a model you choose — local or remote, swappable anytime — with
a large knowledge base of the Kali Linux tool ecosystem, so a penetration tester can work through
chat and agentic tool use instead of memorizing command syntax across hundreds of tools.

It's built to work fully offline/air-gapped once set up, and to work just as well online. Windows
is the primary development target; Kali Linux is a first-class, native target brought to full
parity through the same execution-backend abstraction that already makes "run this command
somewhere" work identically whether that "somewhere" is local, SSH to a remote Kali box, or a
WSL2/VM instance.

## Features

- **Native desktop app.** Its own window, not a browser page — built with Electron, packaged as a
  Windows installer/portable exe and a Linux AppImage/.deb.
- **Model-agnostic, switchable anytime.** Ollama, llama.cpp, LM Studio, or any OpenAI-compatible
  remote API — pick one and change it from Settings with no restart.
- **A real Kali tool knowledge base.** 267 tools documented across 14 categories (recon/scanning,
  wireless, web application, password attacks, vulnerability analysis, database assessment,
  sniffing/spoofing, post-exploitation, forensics/reversing, cloud security, mobile security,
  social engineering, reporting, and exploitation-framework navigation), sourced and
  cross-checked against Kali's own `kali.org/tools/` pages — what each tool is for, its real
  flags, runnable examples, and (where confirmed) version/source/last-verified metadata.
  Browsable in a dedicated Tools tab, retrieved hybrid (keyword + embedding) by the agent.
  Not a claim of literal 1:1 coverage of every package in `kali-linux-everything` (that's
  600+ packages, many of them support libraries rather than directly-run tools) — see
  [docs/RETRIEVAL.md](docs/RETRIEVAL.md) for what's covered and what's explicitly not yet.
- **An actual agent loop**, not a chatbot: think → act (run a command / query the knowledge base) →
  observe → continue, with a live, expandable activity trace.
- **Targets tab** to track in-scope hosts/networks per engagement.
- **Skills system**: plain, directly-editable Markdown files (two premade Wi-Fi skills ship today),
  importable and extensible.
- **Kali tool scan + one-click install/update**, wired through the same execution backend that
  runs agent commands.
- **No app-level usage policy layered on top of the model.** This is a tool, not a policy engine —
  the model's own judgment and the engagement's written scope are the controls, same as any other
  dual-use pentest tooling (Metasploit, Burp Suite, aircrack-ng).

## Status

🚧 Active development. The foundation (Electron/React/TS app, model providers, agent core,
execution backends, RAG knowledge base, Targets, Skills) is in place and builds cleanly. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design and build-phase plan, and the
repo's commit history for what's landed so far.

## Getting started

```powershell
npm install
npm run typecheck   # tsc -b --noEmit
npm run build        # builds main, preload, and renderer
npm run electron:dev # runs the app in dev mode
```

To package a standalone Windows build:

```powershell
npm run package:win
```

> Packaging on Windows needs symlink creation permission (enable Developer Mode in Windows
> Settings, or run from an elevated shell) — electron-builder's cross-platform signing tool
> requires it even for an unsigned Windows build.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — the single source of truth for what's built,
what's planned, and why. Key pieces:

- `src/main` — Electron main process: model providers, agent loop, execution backends (local +
  SSH), RAG retrieval, settings/targets/skills storage, Kali tool scan/install, Wi-Fi adapter
  detection, hardware/model advisor.
- `src/renderer` — the React UI (graphite theme): Chats, Projects, Tools, Targets, Settings.
- `src/shared` — IPC contract and data types shared between main and renderer.
- `rag/categories/*.json` — the knowledge base, one file per tool category (schema in
  `rag/SCHEMA.md`). Retrieval over it is hybrid (BM25 + local embedding model, configurable in
  Settings) — see [docs/RETRIEVAL.md](docs/RETRIEVAL.md) for the pipeline and real measured
  retrieval-quality numbers, not assumed ones.
- `skills/*.md` — user-editable agent skills, including the premade Wi-Fi ones.

## Ethical use

This project is intended **strictly for use on systems you own or have explicit, written
authorization to test.** It is a tool to assist authorized penetration testers and security
researchers, not a tool for unauthorized access. Unauthorized use against systems you don't have
permission to test is illegal and is not the intended or supported use of this project.
