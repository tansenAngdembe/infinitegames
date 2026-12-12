"use client";

import { useState } from "react";
import { CheckCircle2, Mail, MessageSquare } from "lucide-react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("feedback");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="rounded-[10px] border border-emerald-300 bg-emerald-50 p-6 text-emerald-900 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-200">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h2 className="text-base font-semibold">Message Received</h2>
            <p className="mt-1 text-sm opacity-90">
              Thank you, {name}. Your note regarding{" "}
              <span className="font-medium capitalize">{topic}</span> has been
              recorded. For urgent inquiries you can also email{" "}
              <a
                href="mailto:support@playgrid.games"
                className="underline font-medium"
              >
                support@playgrid.games
              </a>
              .
            </p>
            <button
              type="button"
              onClick={() => {
                setName("");
                setEmail("");
                setMessage("");
                setSubmitted(false);
              }}
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-[var(--accent)] px-4 text-xs font-medium text-white"
            >
              Send another message
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Your Name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Morgan"
            className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="contact-email"
            className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
          >
            Email Address
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@example.com"
            className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-topic"
          className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
        >
          Topic
        </label>
        <select
          id="contact-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
        >
          <option value="feedback">General Feedback or Game Suggestion</option>
          <option value="bug">Report a Bug or Mobile Issue</option>
          <option value="privacy">Privacy or Cookie Inquiry</option>
          <option value="business">Advertising &amp; Partnerships</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="mb-1.5 block text-xs font-medium text-[var(--text-primary)]"
        >
          Message
        </label>
        <textarea
          id="contact-message"
          required
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us which game or feature you're writing about..."
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
        />
      </div>

      <button
        type="submit"
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-foreground)] transition-colors hover:bg-[var(--accent-hover)]"
      >
        <MessageSquare className="h-4 w-4" />
        Send Message
      </button>

      <div className="mt-6 flex items-center gap-2 border-t border-[var(--border)] pt-5 text-xs text-[var(--text-secondary)]">
        <Mail className="h-4 w-4 text-[var(--accent)]" />
        <span>
          Direct email:{" "}
          <a
            href="mailto:support@playgrid.games"
            className="font-medium text-[var(--text-primary)] underline"
          >
            support@playgrid.games
          </a>
        </span>
      </div>
    </form>
  );
}
