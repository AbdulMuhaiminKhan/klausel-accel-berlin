// Public source links per catalog rule, collected at build time by scripts/sources.ts.
import SOURCES from "@/data/sources.json";

const MAP = SOURCES as Record<string, { title: string; url: string }[]>;

export function lawLink(id: string | null | undefined): { title: string; url: string } | undefined {
  return id ? MAP[id]?.[0] : undefined;
}
