"use client";

// Small shared UI building blocks so every tab looks and behaves the same.

import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { InspectionCheck } from "@/lib/escrow-actions";
import { explorerTxUrl } from "@/lib/escrow-status";

/* ---------- Icons (inline SVG, decorative) ---------- */

type IconName =
  | "wallet"
  | "shield"
  | "qr"
  | "check"
  | "x"
  | "alert"
  | "info"
  | "external"
  | "key"
  | "lock";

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

/* ---------- Button ---------- */

const VARIANTS = {
  primary: "bg-blue-600 text-white hover:bg-blue-500",
  secondary: "border border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800",
  success: "bg-emerald-600 text-white hover:bg-emerald-500",
  warning: "bg-amber-500 text-slate-950 hover:bg-amber-400",
  ghost: "text-slate-300 hover:bg-slate-800",
} as const;

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANTS;
  size?: "sm" | "md";
  loading?: boolean;
}) {
  const sizing = size === "sm" ? "min-h-9 px-3 py-1.5 text-sm" : "min-h-12 px-4 py-3";
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-50 ${sizing} ${VARIANTS[variant]} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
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
}: {
  id: string;
  icon?: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg shadow-black/20 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {icon && (
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300">
              <Icon name={icon} className="h-5 w-5" />
            </span>
          )}
          <div>
            <h2 id={`${id}-heading`} className="text-lg font-semibold text-white">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm leading-relaxed text-slate-400">{description}</p>
            )}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ---------- Alert ---------- */

const ALERT_TONES = {
  error: { box: "border-red-500/40 bg-red-500/10 text-red-200", icon: "alert" as const },
  warning: { box: "border-amber-500/40 bg-amber-500/10 text-amber-200", icon: "alert" as const },
  info: { box: "border-blue-500/30 bg-blue-500/10 text-blue-200", icon: "info" as const },
  success: { box: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200", icon: "check" as const },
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
      className={`flex gap-3 rounded-xl border p-3 text-sm leading-relaxed ${style.box}`}
    >
      <Icon name={style.icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1 break-words">{children}</div>
    </div>
  );
}

/* ---------- Progress line with optional explorer link ---------- */

export function ProgressLine({
  text,
  busy,
  hash,
}: {
  text: string;
  busy?: boolean;
  hash?: string;
}) {
  if (!text) return null;
  return (
    <p role="status" className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
      {busy && <Spinner className="h-4 w-4 text-blue-300" />}
      <span className="break-all">{text}</span>
      {hash && (
        <a
          href={explorerTxUrl(hash)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-xs text-blue-400 underline"
        >
          {hash.slice(0, 8)}…
          <Icon name="external" className="h-3 w-3" />
          <span className="sr-only"> (opens Stellar Expert)</span>
        </a>
      )}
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
        allPass ? "border-emerald-500/30 bg-emerald-500/5" : "border-red-500/40 bg-red-500/5"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-full ${
              allPass ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"
            }`}
          >
            <Icon name={allPass ? "shield" : "alert"} className="h-4 w-4" />
          </span>
          <div>
            <h4 className={`font-semibold ${allPass ? "text-emerald-300" : "text-red-300"}`}>
              {allPass ? `${subject} review passed` : `${subject} review FAILED. Do not sign.`}
            </h4>
            <p className="text-xs text-slate-400">
              {passed}/{checks.length} checks passed · not signed yet
            </p>
          </div>
        </div>
        {aside}
      </div>

      <ul className="space-y-1.5 text-sm">
        {checks.map((check) => (
          <li key={check.label} className="flex gap-2">
            <Icon
              name={check.ok ? "check" : "x"}
              className={`mt-0.5 h-4 w-4 shrink-0 ${check.ok ? "text-emerald-400" : "text-red-400"}`}
            />
            <span className="min-w-0">
              <span className={check.ok ? "text-slate-200" : "font-medium text-red-200"}>
                {check.label}
              </span>
              <span className="sr-only">{check.ok ? " passed" : " failed"}</span>
              {check.detail && (
                <span className="ml-1 break-all font-mono text-xs text-slate-500">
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
  "w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 disabled:opacity-60";

export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-200">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
