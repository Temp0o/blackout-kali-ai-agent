# RAG knowledge base — tool record schema (v2)

Each category file under `rag/categories/*.json` is a JSON array of tool records. v2 adds
provenance/maintainability fields (§5 of the project's RAG expansion request) on top of the
original v1 shape — **all new fields are optional**, so every v1 record already in the repo
remains valid; backfill them opportunistically rather than rewriting everything at once.

```jsonc
{
  "name": "nmap",
  "category": "recon-scanning",
  "summary": "One or two sentences: what the tool is and what it's for.",
  "useCases": ["Short phrase", "Short phrase", "..."],
  "commands": [
    {
      "cmd": "nmap -sV -sC <target>",
      "explanation": "What this invocation does and why you'd reach for it.",
      "example": "nmap -sV -sC 10.0.0.5"
    }
  ],
  "related": ["masscan", "rustscan"],

  // ---- v2 fields, all optional ----
  "installation": {
    "aptPackage": "nmap",
    "command": "apt install nmap",
    "dependencies": ["libpcap0.8"],
    "preinstalledOnKali": true
  },
  "prerequisites": "Needs raw-socket privileges (root or CAP_NET_RAW) for SYN/UDP scans.",
  "expectedOutput": "What a successful run looks like and how to read it — e.g. open/closed/\
filtered port states, what 'filtered' usually implies.",
  "troubleshooting": [
    { "issue": "All ports show filtered", "fix": "A firewall is likely dropping probes; try -Pn or a different scan type." }
  ],
  "sourceUrls": ["https://nmap.org/book/man.html", "https://www.kali.org/tools/nmap/"],
  "version": "7.95",
  "lastVerified": "2025-06-01",
  "confidence": "verified"
}
```

Field notes:
- `installation.preinstalledOnKali`: true for tools in the default Kali install, not just
  "Everything". `aptPackage` is the actual apt package name when it differs from `name`.
- `confidence`: `"verified"` when the entry was checked against an authoritative source (official
  Kali tools page, upstream docs/man page, or direct `--help` output) during this pass;
  `"unverified"` when it's compiled from general knowledge without that direct check. Never omit
  this once a record has been reviewed — it's the line between "known-good" and "needs a check"
  that keeps a growing knowledge base maintainable (§5).
- `sourceUrls`: prefer the official Kali tools page (`kali.org/tools/<name>/`) plus the upstream
  project's own docs/man page over secondary sources.
- `lastVerified`: ISO date (`YYYY-MM-DD`) of the pass that confirmed the entry's commands/flags
  still match the tool's current behavior — not the date the JSON file happened to be edited.

Rules (unchanged from v1, still apply):
- `category` must match the file's own category slug (one array per file, one category each).
- 3–8 commands per tool is plenty; favor the commands a working pentester actually reaches for.
- Every `example` must be a syntactically real invocation of that tool (plausible target/flags),
  not a placeholder like `<args>`.
- No destructive-target framing baked into examples (no real-looking hostnames of actual
  organizations) — use RFC 5737/1918 example addresses (`10.x.x.x`, `192.168.x.x`, `192.0.2.x`,
  `example.com`) only.
- Output must be valid JSON, UTF-8, no comments, no trailing commas.
- A tool name must not already exist in another category file — duplicate-name entries across
  files are a maintainability bug (see `scripts/check-rag-duplicates.mjs`), not a feature.
