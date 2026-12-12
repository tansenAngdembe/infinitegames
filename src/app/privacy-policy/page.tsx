import type { Metadata } from "next";
import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy & Cookie Information – PlayGrid",
  description:
    "Read PlayGrid's Privacy Policy and Cookie Information, including how LocalStorage saves game progress and how Google AdSense uses advertising cookies.",
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <article className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Privacy Policy &amp; Cookie Information
        </h1>
        <p className="mt-2 text-xs text-[var(--text-muted)]">
          Last updated: April 1, 2026
        </p>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              1. Overview
            </h2>
            <p className="mt-2">
              PlayGrid (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or
              &ldquo;the site&rdquo;) provides free browser-based mini games
              without requiring user accounts, logins, or personal profile
              registration. This Privacy Policy explains what limited data is
              stored locally on your device, how third-party advertising
              services such as Google AdSense may use cookies, and how you can
              manage your preferences.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              2. Local Browser Storage (LocalStorage)
            </h2>
            <p className="mt-2">
              To improve your playing experience without requiring an account,
              PlayGrid stores the following non-personal gameplay data directly
              in your browser&apos;s LocalStorage:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Personal high scores and win streaks for individual games.</li>
              <li>Your list of favorited and recently played games.</li>
              <li>
                In-progress game boards (such as active 2048, Sudoku, and Daily
                Word Guess rounds).
              </li>
              <li>Your selected Light or Dark appearance preference.</li>
            </ul>
            <p className="mt-2">
              This data stays exclusively on your device and is never uploaded
              to a PlayGrid server. You may clear it anytime via your browser
              site settings.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              3. Cookies and Google AdSense Advertising
            </h2>
            <p className="mt-2">
              When advertising is enabled on PlayGrid, we partner with Google
              AdSense to display clearly labeled advertisements. Third-party
              vendors, including Google, use cookies to serve ads based on your
              prior visits to this website or other websites on the internet.
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                Google&apos;s use of advertising cookies enables Google and its
                partners to serve ads to you based on your visit to PlayGrid
                and/or other sites across the web.
              </li>
              <li>
                You may opt out of personalized advertising at any time by
                visiting{" "}
                <a
                  href="https://www.google.com/settings/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--accent)] underline"
                >
                  Google Ads Settings
                </a>
                .
              </li>
              <li>
                You can also manage third-party vendor cookies for personalized
                advertising via{" "}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--accent)] underline"
                >
                  aboutads.info
                </a>{" "}
                or your browser&apos;s cookie controls.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              4. Children&apos;s Privacy
            </h2>
            <p className="mt-2">
              PlayGrid does not knowingly collect personally identifiable
              information from children under the age of 13. Because no account
              creation is required, visitors can play our games without
              submitting personal details.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              5. Your Privacy Rights &amp; Contact
            </h2>
            <p className="mt-2">
              Depending on your jurisdiction (including EEA/UK GDPR and
              California CCPA/CPRA), you may have rights regarding cookie
              consent, personalized advertising opt-outs, and data inquiries. If
              you have any questions about this Privacy Policy, please reach out
              via our{" "}
              <Link
                href="/contact"
                className="font-medium text-[var(--accent)] underline"
              >
                Contact page
              </Link>{" "}
              or email{" "}
              <a
                href="mailto:support@playgrid.games"
                className="font-medium text-[var(--accent)] underline"
              >
                support@playgrid.games
              </a>
              .
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
