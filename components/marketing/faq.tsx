import { ChevronDown } from "lucide-react";

export const FAQ: { q: string; a: string }[] = [
  {
    q: "Where does my data come from?",
    a: "Straight from your own Google Search Console account, the same numbers Google shows you, made easier to read. We never guess your traffic from third-party estimates.",
  },
  {
    q: "Is it safe to connect my Google account?",
    a: "We ask for read-only access to Search Console and nothing else. We can't change your site, your settings or anything in your Google account, and you can disconnect at any time.",
  },
  {
    q: "Why is the newest data two or three days old?",
    a: "Google publishes Search Console data with a delay of about two days. Every dashboard shows exactly which day the data runs through, so a delay is never mistaken for a drop.",
  },
  {
    q: "I've never used Search Console. Can I still use SimpleRank?",
    a: "Yes. Setting it up is free and takes a few minutes, and we'll walk you through it. Google starts collecting data from the day you verify your site.",
  },
  {
    q: "Do you sell my data or use it to train AI?",
    a: "No. Your data is used only to show you your dashboard and reports. We don't sell it, share it with advertisers, or use it to train AI models.",
  },
  {
    q: "Can I cancel any time?",
    a: "Yes. Paid plans are month to month. Cancel from Billing and you keep access until the end of the period you paid for, then move to the Free plan.",
  },
];

/** Native <details>: accessible, keyboard-friendly, and zero JavaScript. */
export function Faq() {
  return (
    <section aria-labelledby="faq-title">
      <h2 id="faq-title" className="text-2xl font-semibold tracking-tight">
        Questions, answered
      </h2>
      <div className="mt-6 divide-y rounded-xl border bg-card">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="group px-5 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {q}
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="pb-4 text-sm leading-relaxed text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
