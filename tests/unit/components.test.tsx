import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KpiCard } from "@/components/kpi-card";
import { DataTable } from "@/components/data-table";
import { TooltipProvider } from "@/components/ui/tooltip";

const wrap = (ui: React.ReactNode) => render(<TooltipProvider>{ui}</TooltipProvider>);

describe("KpiCard", () => {
  it("shows the compact value and a good delta with an accessible description", () => {
    wrap(<KpiCard label="Clicks" value={12_940} previous={10_000} periodLabel="previous 28 days" />);
    expect(screen.getByTestId("kpi-value")).toHaveTextContent("12.9K");
    expect(screen.getByText("up 29.4% vs previous 28 days")).toBeInTheDocument();
    expect(document.querySelector("[data-sentiment]")).toHaveAttribute("data-sentiment", "good");
  });
  it("colours an improving position as good even though the number went down", () => {
    wrap(<KpiCard label="Avg. position" value={5} previous={9} format="position" />);
    expect(document.querySelector("[data-sentiment]")).toHaveAttribute("data-sentiment", "good");
  });
  it("inverts colour with lowerIsBetter", () => {
    wrap(<KpiCard label="Errors" value={30} previous={20} lowerIsBetter />);
    expect(document.querySelector("[data-sentiment]")).toHaveAttribute("data-sentiment", "bad");
  });
  it("shows a dash and no delta without data", () => {
    wrap(<KpiCard label="CTR" value={null} format="percent" previous={0.1} />);
    expect(screen.getByTestId("kpi-value")).toHaveTextContent("—");
    expect(document.querySelector("[data-sentiment]")).toBeNull();
  });
});

describe("DataTable", () => {
  type Row = { id: number; name: string; clicks: number | null };
  const rows: Row[] = [
    { id: 1, name: "beta", clicks: 5 },
    { id: 2, name: "alpha", clicks: 50 },
    { id: 3, name: "gamma", clicks: null },
  ];
  const columns = [
    { key: "name", header: "Name", sortValue: (r: Row) => r.name },
    { key: "clicks", header: "Clicks", sortValue: (r: Row) => r.clicks, cell: (r: Row) => String(r.clicks ?? "—") },
  ];
  const names = () => screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);

  it("applies the initial sort with nulls last, and toggles direction", async () => {
    render(<DataTable caption="t" columns={columns} rows={rows} rowKey={(r) => r.id} initialSort={{ key: "clicks", dir: "desc" }} />);
    expect(names()).toEqual(["alpha", "beta", "gamma"]);
    const header = screen.getByRole("columnheader", { name: /clicks/i });
    expect(header).toHaveAttribute("aria-sort", "descending");
    await userEvent.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "ascending");
    expect(names()).toEqual(["beta", "alpha", "gamma"]);
  });
  it("renders the empty message", () => {
    render(<DataTable caption="t" columns={columns} rows={[]} rowKey={(r) => r.id} empty="Nothing here" />);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });
});
