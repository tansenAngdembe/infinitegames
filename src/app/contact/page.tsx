import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { ContactForm } from "@/components/layout/ContactForm";
import { LibraryInfoLayout } from "@/components/layout/LibraryInfoLayout";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Us – PlayGrid Online Arcade",
  description:
    "Contact the PlayGrid team with game feedback, bug reports, privacy requests, or general questions.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <LibraryInfoLayout activeSection="contact">
      <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)] sm:text-3xl">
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
    </LibraryInfoLayout>
  );
}
