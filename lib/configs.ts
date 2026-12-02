import { MODELS, type ModelRef } from "./llm";
import type { Mode } from "./check";

export const CONFIGS: Record<string, { label: string; checker: ModelRef; mode: Mode }> = {
  nemotron: { label: "Klausel pipeline · Nemotron (open)", checker: MODELS.checker, mode: "catalog" },
  deepseek: { label: "Klausel pipeline · DeepSeek (open)", checker: MODELS.alt, mode: "catalog" },
  claude: { label: "Klausel pipeline · Claude (closed)", checker: MODELS.baseline, mode: "catalog" },
  "claude-direct": { label: "Baseline · Claude asked directly", checker: MODELS.baseline, mode: "generic" },
  openai: { label: "Klausel pipeline · OpenAI (closed)", checker: MODELS.openai, mode: "catalog" },
  "openai-direct": { label: "Baseline · OpenAI asked directly", checker: MODELS.openai, mode: "generic" },
  "nemotron-direct": { label: "Baseline · Nemotron asked directly", checker: MODELS.checker, mode: "generic" },
};
