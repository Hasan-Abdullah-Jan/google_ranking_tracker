/** One row of the Keywords table: a search query or a page. Shared by the demo, the database and the UI. */
export type KeywordListRow = {
  /** Database id (as text) for real sites; the query or URL itself for the demo. */
  id: string;
  /** The query, or the page URL. */
  label: string;
  /** Queries only (null on pages). */
  isTracked: boolean | null;
  isBranded: boolean | null;
  clicks: number;
  impressions: number;
  /** Ratio, 0.042 = 4.2%. Null without impressions. */
  ctr: number | null;
  position: number | null;
  /** Positive = more clicks than the comparison period. */
  clicksChange: number;
  /** Positive = moved up (a lower position number). */
  positionChange: number | null;
  /** Daily clicks for the sparkline, oldest first. */
  spark: number[] | null;
};

export type KeywordList = { rows: KeywordListRow[]; total: number };
