import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { ContactForm } from "@/components/layout/ContactForm";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Us – PlayGrid Online Arcade",
  description:
    "Contact the PlayGrid team with game feedback, bug reports, privacy requests, or general questions.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Contact Us
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
          Have a suggestion for a new mini game, spotted a bug on your phone or
          browser, or need help with privacy and cookie preferences? Send us a
          message below.
        </p>

        <div className="mt-6">
          <ContactForm />
        </div>
      </div>
    </div>
  );
}
