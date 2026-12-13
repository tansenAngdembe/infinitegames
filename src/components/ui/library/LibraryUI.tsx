"use client";

import React, { type ButtonHTMLAttributes, type ReactNode } from "react";

export interface LibraryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "warm";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

export function LibraryButton({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: LibraryButtonProps) {
  const sizeCls =
    size === "lg"
      ? "min-h-[48px] px-6 text-base font-extrabold rounded-[14px]"
      : size === "sm"
        ? "min-h-[38px] px-3.5 text-sm font-bold rounded-[10px]"
        : "min-h-[44px] px-4.5 text-[15px] font-bold rounded-[12px]";

  const variantCls =
    variant === "primary"
      ? "bg-[#10B981] text-[#04150F] shadow-[0_4px_0_0_#059669] hover:bg-[#34D399] active:translate-y-[1px]"
      : variant === "warm"
        ? "bg-[#F59E0B] text-[#1C1302] shadow-[0_4px_0_0_#B45309] hover:bg-[#FBBF24] active:translate-y-[1px]"
        : variant === "secondary"
          ? "border border-[#2E374D] bg-[#222838] text-[#F8FAFC] hover:border-[#475577] hover:bg-[#2B3347]"
          : "text-[#C0CADB] hover:bg-[#222838] hover:text-[#F8FAFC]";

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 motion-reduce:transition-none motion-reduce:active:scale-100 ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function LibraryBadge({
  variant = "neutral",
  children,
  className = "",
}: {
  variant?: "accent" | "warm" | "live" | "neutral";
  children: ReactNode;
  className?: string;
}) {
  const cls =
    variant === "accent"
      ? "bg-[#10B981]/20 text-[#34D399] border-[#10B981]/40"
      : variant === "warm"
        ? "bg-[#F59E0B] text-[#1C1302] border-[#FBBF24]"
        : variant === "live"
          ? "bg-[#059669] text-white border-[#34D399]/50"
          : "bg-[#252C3D] text-[#C0CADB] border-[#343E56]";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-extrabold tracking-tight ${cls} ${className}`}
    >
      {children}
    </span>
  );
}

export function LibraryCard({
  level = 2,
  className = "",
  children,
}: {
  level?: 1 | 2 | 3;
  className?: string;
  children: ReactNode;
}) {
  const bg =
    level === 1
      ? "bg-[#161922] border-[#242B3D]"
      : level === 3
        ? "bg-[#252C3D] border-[#36415C]"
        : "bg-[#1C212E] border-[#2A3246]";

  return (
    <div className={`rounded-[16px] border shadow-[0_8px_24px_-8px_rgba(0,0,0,0.55)] ${bg} ${className}`}>
      {children}
    </div>
  );
}

export interface LibraryTabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function LibraryTabs<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel,
}: {
  items: readonly LibraryTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="pg-no-scrollbar flex items-center gap-2 overflow-x-auto py-1"
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-extrabold transition-all duration-150 motion-reduce:transition-none ${
              active
                ? "border-[#10B981] bg-[#10B981] text-[#04150F] shadow-[0_4px_14px_rgba(16,185,129,0.3)]"
                : "border-[#2B3348] bg-[#1C212E] text-[#C0CADB] hover:border-[#424E6E] hover:bg-[#252C3D] hover:text-white"
            }`}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                  active ? "bg-[#04150F]/20 text-[#04150F]" : "bg-[#262D3F] text-[#9AA8BE]"
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function LibrarySkeleton({ className = "h-44 w-full" }: { className?: string }) {
  return <div aria-hidden="true" className={`pg-skeleton rounded-[16px] ${className}`} />;
}

export function LibraryEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-[16px] border border-[#2A3246] bg-[#1C212E] p-8 text-center sm:p-10">
      <p className="text-lg font-extrabold text-[#F8FAFC]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#C0CADB]">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <LibraryButton variant="secondary" size="sm" onClick={onAction}>
            {actionLabel}
          </LibraryButton>
        </div>
      )}
    </div>
  );
}
