/**
 * Brand matching: decides whether a search is someone looking for you by name ("leaf and kettle hours")
 * rather than for what you offer. Branded clicks are kept apart so growth numbers stay honest.
 */

/** Lowercase, accents removed, punctuation turned into spaces, spaces collapsed. */
export function normalizeTerm(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Clean, de-duplicated brand terms; blank entries dropped. */
export function cleanBrandTerms(terms: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const term of terms) {
    const n = normalizeTerm(term);
    if (n.length >= 2 && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/**
 * True when the query contains a brand term as whole words, or when the squashed forms match
 * ("leafandkettle" and "leaf and kettle" are the same brand).
 */
export function isBranded(query: string, brandTerms: readonly string[]): boolean {
  const q = normalizeTerm(query);
  if (!q) return false;
  const padded = ` ${q} `;
  const squashed = q.replace(/ /g, "");
  return cleanBrandTerms(brandTerms).some((term) => {
    if (padded.includes(` ${term} `)) return true;
    const termSquashed = term.replace(/ /g, "");
    return termSquashed.length >= 4 && squashed.includes(termSquashed);
  });
}

/**
 * Suggests brand terms from a domain: `www.leaf-and-kettle.co.uk` → ["leaf and kettle", "leafandkettle"].
 * The user can edit them during onboarding.
 */
const COUNTRY_SECOND_LEVEL = new Set(["co", "com", "org", "net", "ac", "gov", "edu", "ltd", "plc", "or", "ne"]);

export function suggestBrandTerms(domain: string): string[] {
  const host = domain.toLowerCase().replace(/^www\./, "");
  const labels = host.split(".");
  // Drop the public suffix: the last label, plus a second one for country domains like .co.uk / .com.au.
  const tld = labels[labels.length - 1];
  const secondLevel = labels.length > 2 && tld.length === 2 && COUNTRY_SECOND_LEVEL.has(labels[labels.length - 2]) ? 2 : 1;
  const name = labels.slice(0, Math.max(1, labels.length - secondLevel)).pop() ?? host;
  const spaced = normalizeTerm(name);
  return cleanBrandTerms([spaced, spaced.replace(/ /g, "")]);
}
