import type { HardwareProfile } from "./hardwareProbe.js";
import { CHAT_MODEL_CATALOG, EMBEDDING_MODEL_CATALOG, type ChatModelCandidate, type EmbeddingModelCandidate } from "./modelCatalog.js";

export interface ModelPick<T> {
  recommended: T;
  runnerUp: T | null;
  reasoning: string;
  alreadyInstalled: boolean;
  needsDownloadGB: number; // 0 if alreadyInstalled
}

export interface AdvisorResult {
  hardware: HardwareProfile;
  chat: ModelPick<ChatModelCandidate>;
  embedding: ModelPick<EmbeddingModelCandidate>;
}

const OS_RESERVE_GB = 4;

function isInstalled(tag: string, installedModels: string[]): boolean {
  // Ollama tags a pulled model like "qwen2.5:7b"; listModels() may return
  // that exact tag or (for some versions) include a digest suffix, so match
  // on the part before any further colon-separated detail beyond repo:tag.
  return installedModels.some((m) => m === tag || m.startsWith(tag + ":"));
}

/**
 * Two independent recommendations (§1) — chat and embedding use different
 * selection logic on purpose. Chat picks the largest model that practically
 * fits (bigger reasons better, once it fits); embedding does NOT default to
 * "biggest wins" — nomic-embed-text is the practical sweet spot across
 * quality/speed/footprint for most hardware, with the larger/heavier
 * options offered only when there's comfortable headroom to justify them.
 */
export function recommend(hardware: HardwareProfile, installedModels: string[]): AdvisorResult {
  const ramBudgetGB = Math.max(0, hardware.totalRamGB - OS_RESERVE_GB);
  const bestGpuVram = Math.max(0, ...hardware.gpus.map((g) => g.vramGB ?? 0));
  // RAM is the real fit budget: Ollama/llama.cpp can always offload to
  // CPU+system RAM, so a model that doesn't fit in VRAM still runs, just
  // more slowly — it is never actually unusable the way "doesn't fit in
  // RAM" would be. Gating the recommendation on VRAM would also compound a
  // documented real-world failure mode: on Windows, reported VRAM
  // (Win32_VideoController.AdapterRAM) is frequently wrong — in testing on
  // a 16GB RX 7800 XT it reported ~4GB — so trusting a low VRAM reading as
  // a hard ceiling can silently under-recommend on hardware that's
  // actually fine. VRAM still matters, just for the speed-expectation note
  // in the reasoning text below, not for what "fits" at all.
  const chat = pickChatModel(ramBudgetGB, bestGpuVram, hardware, installedModels);
  const embedding = pickEmbeddingModel(ramBudgetGB - chat.recommended.approxRamGB, installedModels);

  return { hardware, chat, embedding };
}

function pickChatModel(
  budgetGB: number,
  bestGpuVram: number,
  hardware: HardwareProfile,
  installedModels: string[],
): ModelPick<ChatModelCandidate> {
  const sorted = [...CHAT_MODEL_CATALOG].sort((a, b) => a.paramsB - b.paramsB);
  const fitting = sorted.filter((c) => c.approxRamGB <= budgetGB);
  const chosen = fitting.at(-1) ?? sorted[0]; // smallest model is the floor if nothing "fits"
  const runnerUp = fitting.length > 1 ? fitting.at(-2)! : null;
  const nextUp = sorted[sorted.indexOf(chosen) + 1] ?? null;

  let gpuNote: string;
  if (hardware.gpus.length === 0) {
    gpuNote = "No GPU detected — expect CPU-only inference (usable, but slower than a GPU-accelerated setup).";
  } else {
    const gpuList = hardware.gpus
      .map((g) => `${g.name}${g.vramGB ? ` (~${g.vramGB}GB VRAM)` : " (VRAM unknown)"}`)
      .join(", ");
    gpuNote =
      bestGpuVram >= chosen.approxRamGB
        ? `Detected GPU: ${gpuList} — likely enough VRAM to run this fully GPU-accelerated for fast inference.`
        : `Detected GPU: ${gpuList} — this model will likely spill partly or fully into system RAM (still usable, just not as fast as full GPU acceleration; note that reported VRAM is frequently inaccurate on Windows, so this may be conservative).`;
  }

  let reasoning = `${gpuNote} With ~${budgetGB}GB of system RAM available, "${chosen.ollamaTag}" (${chosen.paramsB}B params, ~${chosen.approxRamGB}GB to run) is the largest model in the catalog that practically fits — bigger models generally reason and follow tool-use instructions better, so the largest-that-fits is the right default.`;
  if (runnerUp) {
    reasoning += ` It was preferred over "${runnerUp.ollamaTag}" (${runnerUp.paramsB}B) because there's enough headroom for the larger model without being tight.`;
  }
  if (nextUp && fitting.length > 0) {
    reasoning += ` The next tier up, "${nextUp.ollamaTag}" (${nextUp.paramsB}B, ~${nextUp.approxRamGB}GB), was not chosen because it would exceed the available budget.`;
  } else if (fitting.length === 0) {
    reasoning += ` Even this smallest cataloged model exceeds a comfortable budget on this machine — expect it to be usable but slow, or consider a remote API backend instead.`;
  }

  return {
    recommended: chosen,
    runnerUp,
    reasoning,
    alreadyInstalled: isInstalled(chosen.ollamaTag, installedModels),
    needsDownloadGB: isInstalled(chosen.ollamaTag, installedModels) ? 0 : chosen.approxDownloadGB,
  };
}

function pickEmbeddingModel(remainingBudgetGB: number, installedModels: string[]): ModelPick<EmbeddingModelCandidate> {
  const byTag = new Map(EMBEDDING_MODEL_CATALOG.map((c) => [c.ollamaTag, c]));
  const default_ = byTag.get("nomic-embed-text")!;
  const tiny = byTag.get("all-minilm")!;
  const large = byTag.get("mxbai-embed-large")!;
  const biggest = byTag.get("bge-m3")!;

  // Already-installed embedding models get strong preference — reusing what
  // the user has is an explicit requirement (§1), not just a nice-to-have.
  const installedCandidate = EMBEDDING_MODEL_CATALOG.find((c) => isInstalled(c.ollamaTag, installedModels));
  if (installedCandidate) {
    return {
      recommended: installedCandidate,
      runnerUp: installedCandidate === default_ ? null : default_,
      reasoning: `"${installedCandidate.ollamaTag}" is already installed, so it's reused rather than recommending a download of a different model that may only be marginally better. ${installedCandidate.qualityNotes}`,
      alreadyInstalled: true,
      needsDownloadGB: 0,
    };
  }

  // Not a "biggest wins" ladder, by design (§1): nomic-embed-text is the
  // default unless memory is extremely tight (favor the tiny model) or
  // there's clearly comfortable headroom beyond the chat model's own
  // footprint (favor the larger, higher-quality options).
  let chosen: EmbeddingModelCandidate;
  let runnerUp: EmbeddingModelCandidate | null;
  let reasoning: string;

  if (remainingBudgetGB < 0.5) {
    chosen = tiny;
    runnerUp = default_;
    reasoning = `Memory is very tight once the chat model is accounted for (~${remainingBudgetGB.toFixed(1)}GB left), so the smallest embedding model ("${tiny.ollamaTag}") is recommended over the usual default ("${default_.ollamaTag}") purely to fit — expect somewhat lower retrieval quality as the trade-off.`;
  } else if (remainingBudgetGB >= 2) {
    chosen = biggest;
    runnerUp = large;
    reasoning = `There's comfortable headroom left (~${remainingBudgetGB.toFixed(1)}GB after the chat model), enough to justify "${chosen.ollamaTag}" over the usual default "${default_.ollamaTag}" — it's the highest-quality, longest-context option in the catalog, at the cost of a larger model and bigger vectors to store. If retrieval speed on a very large knowledge base matters more than this quality edge, "${default_.ollamaTag}" is the safer, faster fallback.`;
  } else if (remainingBudgetGB >= 1) {
    chosen = large;
    runnerUp = default_;
    reasoning = `There's enough spare memory (~${remainingBudgetGB.toFixed(1)}GB after the chat model) to prefer "${chosen.ollamaTag}" over the default "${default_.ollamaTag}" for its generally stronger embedding quality, without reaching for the heaviest option.`;
  } else {
    chosen = default_;
    runnerUp = tiny;
    reasoning = `"${chosen.ollamaTag}" is the practical default: it is not the largest embedding model available, but it gives strong retrieval quality, a long context window (it embeds a full chunk without truncation), and a small footprint — on this hardware that balance beats reaching for a bigger model just because it's bigger.`;
  }

  return {
    recommended: chosen,
    runnerUp,
    reasoning,
    alreadyInstalled: false,
    needsDownloadGB: chosen.approxDownloadGB,
  };
}
