import Link from "next/link";
import { LegalPage } from "@/components/marketing/legal-page";
import { SITE } from "@/lib/site-config";

export const metadata = {
  title: "Privacy Policy",
  description: "What SimpleRank collects, how Google Search Console data is used, and how to delete it.",
};

// Required by Google's OAuth verification: the Limited Use disclosure must appear verbatim on this page.
const LIMITED_USE =
  "SimpleRank's use and transfer to any other app of information received from Google APIs will adhere to Google API Services User Data Policy, including the Limited Use requirements.";

export default function PrivacyPage() {
  const mail = (address: string) => <a href={`mailto:${address}`}>{address}</a>;
  return (
    <LegalPage title="Privacy Policy" updated={SITE.legalLastUpdated}>
      <p>
        {SITE.name} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is operated by {SITE.companyName}. This policy explains what we collect when
        you use {SITE.name}, why, and the choices you have. We keep it short and specific.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>We read your Google Search Console data, read-only, to show you your dashboard, reports and recommendations.</li>
        <li>We never sell your data, use it for advertising, or use it to train AI models.</li>
        <li>You can disconnect Google or delete your account at any time, and we delete your data.</li>
      </ul>

      <h2>Information we collect</h2>
      <h3>Account information</h3>
      <p>
        Your email address, and your name if you sign in with Google. If you sign in with Google, we receive only your basic profile
        (name, email address and profile picture) to create and secure your account.
      </p>
      <h3>Google Search Console data</h3>
      <p>
        When you choose to connect Google Search Console, we ask for the read-only scope{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-sm">webmasters.readonly</code>. With it we read the list of properties you
        can access and their search performance data: queries, pages, clicks, impressions, click-through rate, average position,
        countries and devices. We can&apos;t change anything in your Search Console or Google account.
      </p>
      <h3>Website data</h3>
      <p>
        For the site audit we fetch public pages of the websites you add, the same way a search engine does, and Google PageSpeed
        Insights results for them.
      </p>
      <h3>Billing and usage</h3>
      <p>
        If you subscribe, our payment provider processes your payment details; we receive only your plan, billing status and a
        customer reference, never your full card number. We also keep basic technical logs (such as IP address, browser and error
        reports) to run, secure and debug the service.
      </p>

      <h2>How we use Google user data</h2>
      <p>
        <strong>{LIMITED_USE}</strong>
      </p>
      <p>Specifically, data we receive from Google APIs is:</p>
      <ul>
        <li>used only to provide and improve the user-facing features of {SITE.name} that you see: dashboards, keyword tracking, opportunities, audits and reports;</li>
        <li>never sold, and never transferred to third parties except as needed to provide those features (for example, our hosting and database providers), to comply with law, or as part of a merger or acquisition with your data protected under this policy;</li>
        <li>never used for advertising, retargeting or interest-based ads;</li>
        <li>never used to develop, improve or train generalized or non-personalized AI or machine-learning models;</li>
        <li>never read by people, unless you ask us to for support, it&apos;s needed for security (such as investigating abuse), or the law requires it.</li>
      </ul>
      <p>
        If you turn on AI explanations on a paid plan, we send the specific numbers needed for that explanation (for example, a
        query&apos;s clicks and position) to our AI provider to generate it. The provider may not keep that data or train on it.
      </p>

      <h2>How we store and protect data</h2>
      <ul>
        <li>Data is stored with our database provider and encrypted in transit (TLS) and at rest.</li>
        <li>Google access tokens are additionally encrypted (AES-256-GCM) and never leave our servers or reach your browser.</li>
        <li>Each account can access only its own data, enforced by row-level security in the database.</li>
      </ul>

      <h2>How long we keep data</h2>
      <p>
        We keep your Search Console data for as long as your account is active, up to the history your plan includes (at most 16
        months, the same as Google). When you disconnect Google we delete its tokens immediately. When you delete your account we
        delete your data within 30 days, except where the law requires us to keep billing records.
      </p>

      <h2>Your choices and rights</h2>
      <ul>
        <li>
          <strong>Disconnect Google</strong> from Settings, or revoke access at{" "}
          <a href="https://myaccount.google.com/permissions" rel="noopener noreferrer">
            myaccount.google.com/permissions
          </a>
          .
        </li>
        <li>
          <strong>Delete your account</strong> from Settings, or by emailing {mail(SITE.contactEmail)}.
        </li>
        <li>
          <strong>Access, correct or export</strong> your data by emailing {mail(SITE.contactEmail)}. Depending on where you live
          (for example, under the GDPR or CCPA), you may have further rights, and you may complain to your local data-protection
          authority.
        </li>
      </ul>

      <h2>Service providers</h2>
      <p>
        We use trusted providers to run {SITE.name}: hosting, database and authentication, email delivery, payments, error monitoring,
        and (only if you use AI explanations) an AI model provider. They process data only on our instructions.
      </p>

      <h2>Cookies</h2>
      <p>
        We use only the cookies needed to keep you signed in and remember your preferences, such as light or dark mode. We don&apos;t
        use advertising or cross-site tracking cookies.
      </p>

      <h2>Children</h2>
      <p>{SITE.name} is not meant for children under 16, and we don&apos;t knowingly collect their data.</p>

      <h2>Changes</h2>
      <p>
        If we change this policy in a meaningful way, we&apos;ll tell you by email or in the app before the change takes effect.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy? Email {mail(SITE.contactEmail)}. See also our <Link href="/terms">Terms of Service</Link>.
      </p>
    </LegalPage>
  );
}
