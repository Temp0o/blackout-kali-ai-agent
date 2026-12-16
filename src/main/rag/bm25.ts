/** Plain BM25 over a fixed corpus of {id, text} documents — the keyword half of hybrid retrieval (§6). */

export interface Bm25Doc {
  id: string;
  text: string;
}

const K1 = 1.5;
const B = 0.75;

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9.]+/g) ?? [];
}

export class Bm25Index {
  private docTokens = new Map<string, string[]>();
  private df = new Map<string, number>();
  private avgLen = 0;
  private docCount = 0;

  constructor(docs: Bm25Doc[]) {
    this.docCount = docs.length;
    let totalLen = 0;
    for (const doc of docs) {
      const tokens = tokenize(doc.text);
      this.docTokens.set(doc.id, tokens);
      totalLen += tokens.length;
      for (const term of new Set(tokens)) {
        this.df.set(term, (this.df.get(term) ?? 0) + 1);
      }
    }
    this.avgLen = this.docCount > 0 ? totalLen / this.docCount : 0;
  }

  private idf(term: string): number {
    const df = this.df.get(term) ?? 0;
    return Math.log(1 + (this.docCount - df + 0.5) / (df + 0.5));
  }

  /** Scores every document against the query; higher is more relevant, 0 means no term overlap. */
  scoreAll(query: string): Map<string, number> {
    const queryTerms = tokenize(query);
    const scores = new Map<string, number>();
    if (queryTerms.length === 0) return scores;

    for (const [id, tokens] of this.docTokens) {
      const len = tokens.length || 1;
      let score = 0;
      for (const term of queryTerms) {
        const tf = tokens.filter((t) => t === term).length;
        if (tf === 0) continue;
        const idf = this.idf(term);
        score += idf * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * (len / (this.avgLen || 1))));
      }
      if (score > 0) scores.set(id, score);
    }
    return scores;
  }
}
