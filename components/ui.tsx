"use client";

// Small shared UI building blocks so every tab looks and behaves the same.

import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { InspectionCheck } from "@/lib/escrow-actions";
import { explorerTxUrl } from "@/lib/escrow-status";
import { CopyButton } from "./CopyButton";

/* ---------- Icons (inline SVG, decorative) ---------- */

export type IconName =
  | "wallet"
  | "shield"
  | "qr"
  | "check"
  | "x"
  | "alert"
  | "info"
  | "external"
  | "key"
  | "lock"
  | "arrowDown"
  | "arrowRight"
  | "fingerprint"
  | "copy"
  | "sparkle"
  | "refresh"
  | "clock"
  | "send"
  | "menu";

const PATHS: Record<IconName, ReactNode> = {
  wallet: (
    <>
      <path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1" />
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="M16 13h2" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" />
    </>
  ),
  check: <path d="m5 12 5 5 9-10" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  alert: (
    <>
      <path d="M12 3 2 20h20z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 9-9M17 6l3 3" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  arrowDown: <path d="M12 5v14M19 12l-7 7-7-7" />,
  arrowRight: <path d="M5 12h14M12 5l7 7-7 7" />,
  fingerprint: (
    <>
      <path d="M7.5 4.8A9 9 0 0 1 21 12.6" />
      <path d="M3.5 9A9 9 0 0 1 5 6.4" />
      <path d="M3 13.5v-1a9 9 0 0 1 .1-1.3" />
      <path d="M6.5 19.5A12 12 0 0 1 6 12.5a6 6 0 0 1 11.3-2.8" />
      <path d="M18 13.5c0 2.3-.3 4.6-1 6.5" />
      <path d="M12 12.5c0 3-.6 5.9-1.8 8.5" />
      <path d="M9 12.5a3 3 0 0 1 6 0c0 .9 0 1.8-.1 2.7" />
      <path d="M14.4 18.5 14 20.5" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </>
  ),
  sparkle: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5" />,
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" />
      <path d="M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.6 4.5L20 16" />
      <path d="M20 20v-4h-4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  send: <path d="M5 12h14M13 6l6 6-6 6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
};

export function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`animate-spin ${className}`}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Focus ring (shared) ---------- */

export const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

/* ---------- Button ---------- */

const VARIANTS = {
  primary: "btn-primary text-on-brand",
  white: "btn-white",
  secondary:
    "border border-line-strong bg-transparent text-slate-100 hover:border-white/25 hover:bg-white/[0.06] light:hover:border-black/25 light:hover:bg-black/[0.04]",
  success: "bg-emerald-600 text-on-accent hover:bg-emerald-500 active:bg-emerald-700",
  warning: "bg-amber-500 text-on-bright hover:bg-amber-400 active:bg-amber-600",
  ghost: "text-slate-300 hover:bg-raised hover:text-white",
} as const;

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  className = "",
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANTS;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  /** Leading icon; replaced by a spinner while loading. */
  icon?: IconName;
}) {
  const sizing =
    size === "sm"
      ? "min-h-8 rounded-lg px-3 text-xs"
      : size === "lg"
        ? "min-h-12 rounded-xl px-5 text-[15px]"
        : "min-h-11 rounded-xl px-4 text-sm";
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex select-none items-center justify-center gap-2 text-center font-semibold transition-all duration-150 enabled:hover:scale-[1.015] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none disabled:active:scale-100 ${focusRing} ${sizing} ${VARIANTS[variant]} ${className}`}
    >
      {loading ? <Spinner /> : icon ? <Icon name={icon} className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}

/** A small rounded chip button for quick-fill actions ("Use Demo Roles"). */
export function Chip({
  icon = "sparkle",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconName }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border border-line bg-raised px-2.5 text-[12px] font-medium text-slate-300 transition-all duration-150 hover:border-accent-400/50 hover:text-accent-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 ${focusRing} ${className}`}
    >
      <Icon name={icon} className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

/* ---------- Pill (status badge) ---------- */

export type PillTone = "emerald" | "amber" | "rose" | "accent" | "muted";

const PILL_TONES: Record<PillTone, string> = {
  emerald: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  amber: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  rose: "border-rose-400/25 bg-rose-400/10 text-rose-300",
  accent: "border-accent-400/25 bg-accent-400/10 text-accent-300",
  muted: "border-line bg-raised text-slate-400",
};

const DOT_TONES: Record<PillTone, string> = {
  emerald: "bg-emerald-400",
  amber: "bg-amber-400",
  rose: "bg-rose-400",
  accent: "bg-accent-400",
  muted: "bg-slate-500",
};

export function Pill({
  tone = "muted",
  dot = false,
  live = false,
  className = "",
  children,
}: {
  tone?: PillTone;
  dot?: boolean;
  /** Animate the dot (for "connected / polling" states). */
  live?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${PILL_TONES[tone]} ${className}`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_TONES[tone]} ${live ? "live-dot text-current" : ""}`}
        />
      )}
      {children}
    </span>
  );
}

/* ---------- Card ---------- */

export function Card({
  id,
  icon,
  title,
  description,
  action,
  children,
  className = "",
}: {
  id: string;
  icon?: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={`liquid-glass animate-rise-in relative space-y-6 rounded-3xl p-5 sm:p-7 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          {icon && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-accent-400/15 to-accent-500/5 text-accent-300 ring-1 ring-inset ring-accent-300/20">
              <Icon name={icon} className="h-[18px] w-[18px]" />
            </span>
          )}
          <div className="min-w-0">
            <h2 id={`${id}-heading`} className="text-[17px] font-semibold text-white">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{description}</p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** A recessed area inside a card (never a card inside a card). */
export const insetClass = "rounded-xl bg-raised ring-1 ring-inset ring-line";

/* ---------- Alert ---------- */

const ALERT_TONES = {
  error: { box: "border-rose-400/25 bg-rose-500/10 text-rose-200", icon: "alert" as const },
  warning: { box: "border-amber-400/25 bg-amber-500/10 text-amber-200", icon: "alert" as const },
  info: { box: "border-accent-400/25 bg-accent-500/10 text-accent-200", icon: "info" as const },
  success: { box: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200", icon: "check" as const },
};

export function Alert({
  tone,
  children,
}: {
  tone: keyof typeof ALERT_TONES;
  children: ReactNode;
}) {
  const style = ALERT_TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex gap-3 rounded-xl border px-3.5 py-3 text-[13px] leading-relaxed ${style.box}`}
    >
      <Icon name={style.icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1 break-words">{children}</div>
    </div>
  );
}

/* ---------- Explorer link for a transaction hash ---------- */

export function TxLink({ hash, className = "" }: { hash: string; className?: string }) {
  return (
    <a
      href={explorerTxUrl(hash)}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 rounded font-mono text-xs underline underline-offset-2 transition hover:opacity-80 ${focusRing} ${className}`}
    >
      {hash.slice(0, 8)}…{hash.slice(-4)}
      <Icon name="external" className="h-3 w-3" />
      <span className="sr-only"> (opens Stellar Expert)</span>
    </a>
  );
}

/* ---------- Progress line with optional explorer link ---------- */

export type StatusTone = "info" | "success" | "warning" | "error";

export function ProgressLine({
  text,
  busy,
  hash,
  tone = "info",
}: {
  text: string;
  busy?: boolean;
  hash?: string;
  /** A finished outcome (success / warning / error) shows as a coloured message. */
  tone?: StatusTone;
}) {
  if (!text) return null;
  if (!busy && tone !== "info") {
    return (
      <Alert tone={tone}>
        <p className="break-words">{text}</p>
        {hash && (
          <p className="flex flex-wrap items-center gap-2 pt-1">
            <span className="opacity-80">View on Stellar Expert</span>
            <TxLink hash={hash} />
            <CopyButton value={hash} label="transaction hash" />
          </p>
        )}
      </Alert>
    );
  }
  return (
    <p role="status" className="flex flex-wrap items-center gap-2 text-[13px] text-slate-400">
      {busy && <Spinner className="h-4 w-4 text-accent-300" />}
      <span className="break-words">{text}</span>
      {hash && <TxLink hash={hash} className="text-accent-300" />}
      {hash && <CopyButton value={hash} label="transaction hash" />}
    </p>
  );
}

/* ---------- Transaction review checklist ---------- */

export function ReviewPanel({
  subject,
  checks,
  aside,
  children,
}: {
  /** e.g. "Transaction", "Deployment", "Payment" */
  subject: string;
  checks: InspectionCheck[];
  /** Shown next to the heading (e.g. a countdown). */
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const passed = checks.filter((c) => c.ok).length;
  const allPass = checks.length > 0 && passed === checks.length;

  return (
    <div
      className={`space-y-4 rounded-xl border p-4 ${
        allPass ? "border-emerald-400/25 bg-emerald-500/[0.06]" : "border-rose-400/30 bg-rose-500/[0.07]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              allPass ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
            }`}
          >
            <Icon name={allPass ? "shield" : "alert"} className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h4 className={`text-sm font-semibold ${allPass ? "text-emerald-200" : "text-rose-200"}`}>
              {allPass ? `${subject} review passed` : `${subject} review FAILED. Do not sign.`}
            </h4>
            <p className="tabular text-xs text-slate-400">
              {passed}/{checks.length} checks passed · not signed yet
            </p>
          </div>
        </div>
        {aside}
      </div>

      <ul className="space-y-1.5 text-[13px]">
        {checks.map((check) => (
          <li key={check.label} className="flex gap-2">
            <Icon
              name={check.ok ? "check" : "x"}
              className={`mt-0.5 h-4 w-4 shrink-0 ${check.ok ? "text-emerald-400" : "text-rose-400"}`}
            />
            <span className="min-w-0">
              <span className={check.ok ? "text-slate-200" : "font-medium text-rose-200"}>
                {check.label}
              </span>
              <span className="sr-only">{check.ok ? " passed" : " failed"}</span>
              {check.detail && (
                <span className="ml-1 break-all font-mono text-[11px] text-slate-500">
                  {check.detail}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>

      {children}
    </div>
  );
}

/* ---------- Form field ---------- */

export const inputClass =
  "w-full rounded-xl border border-line-strong bg-black/25 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition-all duration-150 hover:border-white/25 focus:border-accent-400/70 focus:ring-4 focus:ring-accent-400/15 light:bg-white light:hover:border-black/25 disabled:cursor-not-allowed disabled:opacity-55";

export function Field({
  id,
  label,
  hint,
  action,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  /** Shown at the right of the label row (e.g. a quick-fill chip). */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex min-h-7 items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-slate-300">
          {label}
        </label>
        {action}
      </div>
      {children}
      {hint && <p className="mt-1.5 text-[12px] text-slate-500">{hint}</p>}
    </div>
  );
}

/* ---------- Loading skeleton ---------- */

/** A shimmering placeholder block. Size it with className (h-4 w-24...). */
export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton block rounded-md ${className}`} />;
}

/* ---------- "Last updated" stamp ---------- */

/** Shows when a piece of live data was last fetched, e.g. "Updated 14:03:22". */
export function UpdatedAt({ at, label = "Updated" }: { at: number | null; label?: string }) {
  if (!at) return null;
  const date = new Date(at);
  return (
    <p className="text-xs text-slate-500">
      {label}{" "}
      <time dateTime={date.toISOString()} className="tabular">
        {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
      </time>
    </p>
  );
}
