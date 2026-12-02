// Small helpers shared by the client pages.
export type ContractType = "rental" | "employment" | "subscription";

export const TYPE_LABEL: Record<ContractType, string> = {
  rental: "Rental contract",
  employment: "Job contract",
  subscription: "Subscription",
};

export async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error(d.error || "Something went wrong.");
  return d as T;
}

// ---- "My contracts": kept only in this browser ----------------------------------

export type SavedFlag = { flag: string | null; title: string; severity: "high" | "medium" };
export type Saved = {
  id: string;
  savedAt: string;
  name: string;
  type: ContractType;
  text: string;
  flags: SavedFlag[];
};

const KEY = "klausel.library.v1";

export function loadLibrary(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveToLibrary(item: Omit<Saved, "id" | "savedAt">) {
  try {
    const list = loadLibrary().filter((x) => x.text !== item.text);
    list.unshift({ ...item, id: crypto.randomUUID(), savedAt: new Date().toISOString() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {}
}

export function removeFromLibrary(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadLibrary().filter((x) => x.id !== id)));
  } catch {}
}

export function contractName(text: string) {
  const line = text.split("\n").map((l) => l.trim()).find((l) => l.length > 3) ?? "Contract";
  return line.length > 60 ? `${line.slice(0, 57)}…` : line;
}
