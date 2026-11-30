import { describe, expect, it } from "vitest";
import { equipmentItemHref, equipmentListHref, listQueryFromParams, sanitizeListQuery } from "@/lib/equipment-nav";

describe("equipment list navigation", () => {
  it("keeps only known list params", () => {
    expect(sanitizeListQuery("category=abc&q=123&evil=x&platoon=p1")).toBe("q=123&category=abc&platoon=p1");
    expect(sanitizeListQuery("//evil.com")).toBe("");
    expect(sanitizeListQuery(undefined)).toBe("");
  });

  it("round-trips the list query through the item link", () => {
    const from = listQueryFromParams({ category: "akila", q: "שם", page: "2" });
    const href = equipmentItemHref("item1", from);
    const back = sanitizeListQuery(new URL(href, "http://x").searchParams.get("from"));
    expect(equipmentListHref(back)).toBe(`/equipment?${from}`);
  });

  it("falls back to the plain list", () => {
    expect(equipmentItemHref("item1", "")).toBe("/equipment/item1");
    expect(equipmentListHref("")).toBe("/equipment");
  });
});
