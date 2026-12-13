"use client";

import React, { type ReactNode } from "react";
import Link from "next/link";
import { Info, Layers, Mail, ShieldCheck, Volume2, VolumeX } from "lucide-react";
import { useUiMode } from "@/components/layout/UiModeProvider";
import { useAudioSettings } from "@/lib/audio/AudioSettings";
import { AudioManager } from "@/lib/audio/AudioManager";
import { LibraryCard } from "@/components/ui/library/LibraryUI";

export function LibraryInfoLayout({
  activeSection,
  children,
}: {
  activeSection: "about" | "contact" | "privacy";
  children: ReactNode;
}) {
  const { isNewUI, toggleUiMode } = useUiMode();
  const { settings, update } = useAudioSettings();

  if (!isNewUI) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          {children}
        </div>
      </div>
    );
  }

  const navItems = [
    { id: "about" as const, href: "/about", label: "About PlayGrid", icon: Info },
    { id: "contact" as const, href: "/contact", label: "Contact Support", icon: Mail },
    {
      id: "privacy" as const,
      href: "/privacy-policy",
      label: "Privacy & Cookies",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="grid gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-12">
      {/* Left Settings / Section Rail */}
      <aside className="space-y-4 lg:col-span-4">
        <LibraryCard level={2} className="p-4">
          <p className="mb-2 px-2 text-xs font-extrabold uppercase tracking-wider text-[#8E9CB2]">
            Information &amp; Help
          </p>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.id === activeSection;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={`flex min-h-[44px] items-center gap-3 rounded-[12px] px-3.5 text-sm font-extrabold transition-colors ${
                      active
                        ? "bg-[#10B981]/16 text-[#34D399]"
                        : "text-[#C0CADB] hover:bg-[#252C3D] hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </LibraryCard>

        {/* Quick Platform Preferences Card (Same localStorage state & handlers) */}
        <LibraryCard level={2} className="p-4">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-[#8E9CB2]">
            Quick Preferences
          </p>

          <div className="space-y-3.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-bold text-[#F8FAFC]">
                <Layers className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                Game-Library UI
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isNewUI}
                aria-label="Toggle new game-library UI"
                onClick={toggleUiMode}
                className="relative inline-flex h-6 w-11 items-center rounded-full bg-[#10B981]"
              >
                <span className="inline-block h-4 w-4 translate-x-6 rounded-full bg-[#04150F] transition-transform" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-bold text-[#F8FAFC]">
                {settings.masterEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#8E9CB2]" aria-hidden="true" />
                )}
                Master Audio
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.masterEnabled}
                aria-label="Toggle master audio"
                onClick={() => {
                  AudioManager.unlockAudioContext();
                  update({ masterEnabled: !settings.masterEnabled });
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.masterEnabled ? "bg-[#10B981]" : "bg-[#2C354B]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    settings.masterEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        </LibraryCard>
      </aside>

      {/* Right Content Card */}
      <div className="lg:col-span-8">
        <LibraryCard level={2} className="p-6 sm:p-8">
          {children}
        </LibraryCard>
      </div>
    </div>
  );
}
