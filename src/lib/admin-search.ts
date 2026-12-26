/** Rows per page in the admin lists. */
export const ADMIN_PAGE_SIZE = 25;

export type ListSearch = { q?: string; page?: number };
export type UsersSearch = ListSearch & { type?: string };

/** Reads the search text and page number from the address bar, dropping anything unusable. */
export function parseListSearch(search: Record<string, unknown>): ListSearch {
  const out: ListSearch = {};
  const rawQ = search["q"];
  const q = typeof rawQ === "string" || typeof rawQ === "number" ? String(rawQ).trim() : "";
  if (q) out.q = q.slice(0, 80);
  const page = Number(search["page"]);
  if (Number.isInteger(page) && page > 1) out.page = page;
  return out;
}

export function parseUsersSearch(search: Record<string, unknown>): UsersSearch {
  const out: UsersSearch = parseListSearch(search);
  const type = search["type"];
  if (type === "student" || type === "teacher" || type === "none") out.type = type;
  return out;
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
}
