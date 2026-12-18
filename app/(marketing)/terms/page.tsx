import Link from "next/link";
import { LegalPage } from "@/components/marketing/legal-page";
import { SITE } from "@/lib/site-config";

export const metadata = { title: "Terms of Service", description: `The terms for using ${SITE.name}.` };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated={SITE.legalLastUpdated}>
      <p>
        These terms are an agreement between you and {SITE.companyName} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) for your use of{" "}
        {SITE.name}. By creating an account you agree to them. If you use {SITE.name} for an organization, you agree on its behalf.
      </p>

      <h2>1. The service</h2>
      <p>
        {SITE.name} shows you how your websites perform on Google search, using data from your own Google Search Console account,
        audits of your public pages, and recommendations based on both. Features may change as we improve the product.
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>Keep your sign-in email secure; you&apos;re responsible for activity on your account.</li>
        <li>Connect only Search Console properties and websites you&apos;re authorized to access.</li>
        <li>Give accurate information, and tell us if you suspect unauthorized access.</li>
      </ul>

      <h2>3. Acceptable use</h2>
      <p>Don&apos;t:</p>
      <ul>
        <li>break the law, or infringe anyone&apos;s rights;</li>
        <li>try to access other users&apos; data, or probe, scan or attack the service;</li>
        <li>resell, scrape or overload the service, or work around plan limits;</li>
        <li>use the service to audit or crawl websites you don&apos;t own or have permission to test.</li>
      </ul>

      <h2>4. Plans, billing and cancellation</h2>
      <ul>
        <li>The Free plan is free. Paid plans are billed monthly in advance through our payment provider.</li>
        <li>You can cancel any time from Billing. You keep paid features until the end of the period you paid for, then move to the Free plan. We don&apos;t refund partial months unless the law requires it.</li>
        <li>We may change prices with at least 30 days&apos; notice; changes apply from your next billing period.</li>
        <li>Plan limits (websites, keywords, history and so on) are listed on the <Link href="/pricing">pricing page</Link>.</li>
      </ul>

      <h2>5. Your data</h2>
      <p>
        You own your data. You give us permission to process it only to provide the service, as described in our{" "}
        <Link href="/privacy">Privacy Policy</Link>. You can export or delete it at any time.
      </p>

      <h2>6. Recommendations are guidance, not guarantees</h2>
      <p>
        Search rankings depend on Google and many factors outside anyone&apos;s control. Click estimates and recommendations are
        informed estimates from your own data, not promises of results. Google data can be delayed, sampled or revised by Google.
      </p>

      <h2>7. Third-party services</h2>
      <p>
        {SITE.name} relies on Google APIs and other providers. Your use of Google services is also governed by Google&apos;s terms.
        We aren&apos;t responsible for outages or changes in third-party services.
      </p>

      <h2>8. Availability and changes</h2>
      <p>
        We work to keep {SITE.name} available and your data safe, but the service is provided &ldquo;as is&rdquo;, without warranties
        of any kind, to the extent the law allows. We may update these terms; for meaningful changes we&apos;ll give notice by email
        or in the app before they take effect.
      </p>

      <h2>9. Limitation of liability</h2>
      <p>
        To the extent the law allows, we aren&apos;t liable for indirect or consequential losses, such as lost profits or rankings, and
        our total liability is limited to the amount you paid us in the 12 months before the claim.
      </p>

      <h2>10. Ending the agreement</h2>
      <p>
        You can stop using {SITE.name} and delete your account at any time. We may suspend or close accounts that break these terms,
        with notice where reasonable.
      </p>

      <h2>11. Governing law</h2>
      <p>These terms are governed by the laws of {SITE.jurisdiction}, without regard to conflict-of-law rules.</p>

      <h2>12. Contact</h2>
      <p>
        Questions? Email <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.
      </p>
    </LegalPage>
  );
}
