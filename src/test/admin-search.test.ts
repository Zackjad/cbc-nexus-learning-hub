import { describe, expect, it } from "vitest";

import { pageCount, parseListSearch, parseUsersSearch } from "@/lib/admin-search";

describe("admin list search", () => {
  it("keeps a trimmed search text and a page above 1", () => {
    expect(parseListSearch({ q: "  amina ", page: 3 })).toEqual({ q: "amina", page: 3 });
  });

  it("drops empty text, page 1 and unusable pages", () => {
    expect(parseListSearch({ q: "   ", page: 1 })).toEqual({});
    expect(parseListSearch({ page: -2 })).toEqual({});
    expect(parseListSearch({ page: "abc" })).toEqual({});
  });

  it("accepts only known account types", () => {
    expect(parseUsersSearch({ type: "teacher" })).toEqual({ type: "teacher" });
    expect(parseUsersSearch({ type: "all" })).toEqual({});
    expect(parseUsersSearch({ type: "admin" })).toEqual({});
  });

  it("shows 25 rows per page", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(25)).toBe(1);
    expect(pageCount(26)).toBe(2);
  });
});
