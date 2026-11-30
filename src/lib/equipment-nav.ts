/**
 * Keeps the equipment list's filters (search, type, platoon, status chip, page)
 * when drilling into an item, so "back" returns to the same filtered list.
 * The list query travels as a single `from` search param on item links.
 */

const LIST_KEYS = ["q", "status", "category", "platoon", "filter", "page"] as const;

/** Only known list params survive — `from` is user-controlled. */
export function sanitizeListQuery(raw: string | null | undefined): string {
  if (!raw) return "";
  const src = new URLSearchParams(raw);
  const out = new URLSearchParams();
  for (const k of LIST_KEYS) {
    const v = src.get(k);
    if (v) out.set(k, v);
  }
  return out.toString();
}

/** List query from a page's searchParams object. */
export function listQueryFromParams(sp: Record<string, string | string[] | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val) p.set(k, val);
  }
  return sanitizeListQuery(p.toString());
}

/** Link to an item page, carrying the list query along. */
export function equipmentItemHref(id: string, from?: string): string {
  return from ? `/equipment/${id}?${new URLSearchParams({ from })}` : `/equipment/${id}`;
}

/** Back to the (filtered) equipment list. */
export function equipmentListHref(from?: string): string {
  return from ? `/equipment?${from}` : "/equipment";
}
