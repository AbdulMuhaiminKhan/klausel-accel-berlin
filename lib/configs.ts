import { MODELS, type ModelRef } from "./llm";
import type { Mode } from "./check";

// photo: the contract is given as a phone-style photo (data/photos) that the reader model transcribes first.
export const CONFIGS: Record<string, { label: string; checker: ModelRef; mode: Mode; reader?: ModelRef; photo?: boolean }> = {
  nemotron: { label: "Klausel pipeline · Nemotron (open)", checker: MODELS.checker, mode: "catalog" },
  deepseek: { label: "Klausel pipeline · DeepSeek (open)", checker: MODELS.alt, mode: "catalog" },
  claude: { label: "Klausel pipeline · Claude (closed)", checker: MODELS.baseline, mode: "catalog" },
  "claude-direct": { label: "Baseline · Claude asked directly", checker: MODELS.baseline, mode: "generic" },
  openai: { label: "Klausel pipeline · OpenAI (closed)", checker: MODELS.openai, mode: "catalog" },
  "openai-direct": { label: "Baseline · OpenAI asked directly", checker: MODELS.openai, mode: "generic" },
  "nemotron-photo": { label: "From photos · Nemotron 3.5 Super VL reads and checks", checker: MODELS.checker, reader: MODELS.reader, mode: "catalog", photo: true },
  "claude-photo": { label: "From photos · Claude reads and checks", checker: MODELS.baseline, reader: MODELS.baseline, mode: "catalog", photo: true },
  "nemotron-direct": { label: "Baseline · Nemotron asked directly", checker: MODELS.checker, mode: "generic" },
};

// Setups a visitor may run on the public benchmark page. The closed baselines cost about ten times
// as much per contract, so on the live site they need ALLOW_CLOSED_EVAL=1.
export const canRunLive = (name: string) =>
  Object.hasOwn(CONFIGS, name) &&
  (CONFIGS[name].checker.provider === "tokenfactory" || process.env.NODE_ENV !== "production" || process.env.ALLOW_CLOSED_EVAL === "1");
