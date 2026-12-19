import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { DEMO_SITE } from "@/lib/demo/data";
import { demoKeywordDaily, demoKeywordList } from "@/lib/demo/keywords";
import { addDays, resolveRange } from "@/lib/dates";
import {
  DEFAULT_PARAMS,
  csvCell,
  keywordHref,
  parseKeywordParams,
  sortParams,
  toCsv,
  type KeywordParams,
} from "@/lib/keywords";
import { Sparkline } from "@/components/keywords/sparkline";
import { displayUrl } from "@/components/keywords/row-drawer";

describe("keyword URL state", () => {
  it("defaults everything, and ignores values it doesn't know", () => {
    expect(parseKeywordParams({})).toEqual(DEFAULT_PARAMS);
    expect(parseKeywordParams({ tab: "nope", sort: "drop table", dir: "up", pos: "top100", brand: "x", page: "-3" })).toEqual(DEFAULT_PARAMS);
    expect(parseKeywordParams({ page: "abc" }).page).toBe(1);
  });

  it("tidies the search and caps its length", () => {
    expect(parseKeywordParams({ q: "  green   tea " }).q).toBe("green tea");
    expect(parseKeywordParams({ q: "   " }).q).toBeNull();
    expect(parseKeywordParams({ q: "x".repeat(500) }).q).toHaveLength(100);
  });

  it("drops query-only filters on the Pages tab", () => {
    const p = parseKeywordParams(new URLSearchParams("tab=pages&tracked=1&brand=branded&pos=page2"));
    expect(p).toMatchObject({ tab: "pages", tracked: false, brand: "all", pos: "page2" });
  });

  it("sorts position and text ascending by default, numbers descending", () => {
    expect(parseKeywordParams({ sort: "position" }).dir).toBe("asc");
    expect(parseKeywordParams({ sort: "label" }).dir).toBe("asc");
    expect(parseKeywordParams({ sort: "impressions" }).dir).toBe("desc");
  });

  it("builds short URLs that keep the date range and parse back to the same view", () => {
    const view: KeywordParams = { tab: "queries", q: "oolong & co", tracked: true, brand: "nonbranded", pos: "page1", sort: "position", dir: "asc", page: 3 };
    const href = keywordHref("/sites/demo/keywords", "range=3m&compare=year&page=9", view);
    expect(href).toBe("/sites/demo/keywords?range=3m&compare=year&q=oolong+%26+co&tracked=1&brand=nonbranded&pos=page1&sort=position&page=3");
    expect(parseKeywordParams(new URL(href, "http://x").searchParams)).toEqual(view);
    expect(keywordHref("/k", "", DEFAULT_PARAMS)).toBe("/k");
    expect(keywordHref("", "range=7d", DEFAULT_PARAMS)).toBe("?range=7d");
  });

  it("flips the direction on the same column and starts a new column at its natural direction, on page 1", () => {
    const p = { ...DEFAULT_PARAMS, page: 4 };
    expect(sortParams(p, "clicks")).toMatchObject({ sort: "clicks", dir: "asc", page: 1 });
    expect(sortParams(p, "position")).toMatchObject({ sort: "position", dir: "asc", page: 1 });
    expect(sortParams({ ...p, sort: "position", dir: "asc" }, "position").dir).toBe("desc");
  });
});

describe("CSV export", () => {
  it("defuses spreadsheet formulas in text cells", () => {
    expect(csvCell("=HYPERLINK(\"http://evil\")")).toBe(`"'=HYPERLINK(""http://evil"")"`);
    expect(csvCell("+1 tea")).toBe("'+1 tea");
    expect(csvCell("-tea")).toBe("'-tea");
    expect(csvCell("@tea")).toBe("'@tea");
    expect(csvCell(-5)).toBe("-5"); // numbers are numbers
  });

  it("quotes commas, quotes and line breaks, and leaves empty cells empty", () => {
    expect(csvCell('tea, "green"')).toBe('"tea, ""green"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell(null)).toBe("");
    expect(toCsv([["Query", "Clicks"], ["tea", 3]])).toBe("Query,Clicks\r\ntea,3\r\n");
  });
});

describe("demo keywords", () => {
  const range = resolveRange("28d", DEMO_SITE.latestDataDate);
  const prev = { start: range.prevStart, end: range.prevEnd };
  const list = (p: Partial<KeywordParams>, limit = 1000) =>
    demoKeywordList({ ...DEFAULT_PARAMS, ...p }, range, prev, { limit, offset: 0, sparkStart: null });

  it("sorts by clicks, and every row's change is current minus previous", () => {
    const { rows, total } = list({});
    expect(total).toBeGreaterThan(300);
    expect(rows.map((r) => r.clicks)).toEqual([...rows.map((r) => r.clicks)].sort((a, b) => b - a));
    const tea = rows.find((r) => r.label === "best oolong tea")!;
    const before = demoKeywordList({ ...DEFAULT_PARAMS, q: "best oolong tea" }, prev, prev, { limit: 5, offset: 0, sparkStart: null }).rows[0];
    expect(tea.clicksChange).toBe(tea.clicks - before.clicks);
  });

  it("applies the same filters as the database", () => {
    expect(list({ tracked: true }).rows.every((r) => r.isTracked)).toBe(true);
    expect(list({ brand: "branded" }).rows.every((r) => r.isBranded)).toBe(true);
    expect(list({ brand: "nonbranded" }).rows.some((r) => r.isBranded)).toBe(false);
    expect(list({ pos: "page1" }).rows.every((r) => r.position! > 3 && r.position! <= 10)).toBe(true);
    expect(list({ q: "MATCHA" }).rows.every((r) => r.label.includes("matcha"))).toBe(true);
    const all = list({}).total;
    const buckets = (["top3", "page1", "page2", "beyond"] as const).reduce((n, pos) => n + list({ pos }).total, 0);
    expect(buckets).toBe(all - list({}).rows.filter((r) => r.position === null).length);
  });

  it("sorts position best-first with blanks last, and pages without losing rows", () => {
    const { rows } = list({ sort: "position", dir: "asc" });
    const positions = rows.map((r) => r.position).filter((p) => p !== null);
    expect(positions).toEqual([...positions].sort((a, b) => a! - b!));
    const paged = [0, 50, 100].flatMap((offset) =>
      demoKeywordList({ ...DEFAULT_PARAMS, sort: "position", dir: "asc" }, range, prev, { limit: 50, offset, sparkStart: null }).rows.map((r) => r.id),
    );
    expect(paged).toEqual(rows.slice(0, 150).map((r) => r.id));
  });

  it("returns sparklines for the page and day rows that add up to the row", () => {
    const sparkStart = addDays(range.end, -27);
    const [top] = demoKeywordList(DEFAULT_PARAMS, range, prev, { limit: 1, offset: 0, sparkStart }).rows;
    expect(top.spark).toHaveLength(28);
    expect(top.spark!.reduce((a, b) => a + b, 0)).toBe(top.clicks);
    const days = demoKeywordDaily("queries", top.id, range.start, range.end)!;
    expect(days).toHaveLength(28);
    expect(days.at(-1)!.provisional).toBe(true);
    expect(demoKeywordDaily("queries", "not a demo query", range.start, range.end)).toBeNull();
  });

  it("lists pages with the URL as the label", () => {
    const { rows } = list({ tab: "pages" });
    expect(rows[0].label).toMatch(/^https:\/\/www\.leafandkettle\.example\//);
    expect(rows[0].isTracked).toBeNull();
  });
});

describe("row helpers", () => {
  it("summarises a sparkline for screen readers", () => {
    render(createElement(Sparkline, { values: [0, 0, 1, 1, 5, 6, 7, 8], label: "Clicks" }));
    expect(screen.getByRole("img", { name: "Clicks: rising" })).toBeTruthy();
  });

  it("shortens page URLs to their path", () => {
    expect(displayUrl("https://www.example.com/tea/sencha?x=1")).toBe("/tea/sencha?x=1");
    expect(displayUrl("https://www.example.com/")).toBe("www.example.com/");
    expect(displayUrl("not a url")).toBe("not a url");
  });
});
