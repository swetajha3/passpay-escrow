"use client";

// Temporary placeholder for tabs that are built in later steps.
export function ComingSoonTab({
  title,
  description,
  link,
}: {
  title: string;
  description: string;
  link?: { href: string; label: string };
}) {
  return (
    <section className="space-y-4 rounded-xl border border-dashed border-slate-700 bg-slate-900 p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-slate-400">{description}</p>
      {link && (
        <a
          href={link.href}
          className="inline-block rounded-lg border border-slate-700 px-4 py-3 text-sm font-semibold transition hover:bg-slate-800"
        >
          {link.label}
        </a>
      )}
    </section>
  );
}
