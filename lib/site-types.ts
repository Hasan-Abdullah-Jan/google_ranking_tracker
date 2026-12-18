export type Site = {
  id: string;
  name: string;
  domain: string;
  /** Newest date with any Search Console data; null until the first sync. */
  latestDataDate: string | null;
  /** Newest date with finalized data; later days are provisional. */
  finalDataDate: string | null;
  lastSyncedAt: string | null;
  isDemo: boolean;
};
