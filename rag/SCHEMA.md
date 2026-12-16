# RAG knowledge base — tool record schema

Each category file under `rag/categories/*.json` is a JSON array of tool records using this shape:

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
  "related": ["masscan", "rustscan"]
}
```

Rules:
- `category` must match the file's own category slug (one array per file, one category each).
- 3–8 commands per tool is plenty; favor the commands a working pentester actually reaches for.
- Every `example` must be a syntactically real invocation of that tool (plausible target/flags),
  not a placeholder like `<args>`.
- No destructive-target framing baked into examples (no real-looking hostnames of actual
  organizations) — use RFC 5737/1918 example addresses (`10.x.x.x`, `192.168.x.x`, `192.0.2.x`,
  `example.com`) only.
- Output must be valid JSON, UTF-8, no comments, no trailing commas.
