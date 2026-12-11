import { CONTACT_EMAIL, CONTACT_MAILTO, COPYRIGHT_YEAR, ISSUES_URL, REPO_URL } from "@/lib/links";

const linkClass =
  "transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-400";

/** Quiet footer: network notice, contact, copyright. Navigation lives in the sidebar. */
export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6 lg:px-10 pt-4 text-[12px] text-slate-500">
      <div className="flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p>Stellar Testnet and sandbox services only. No real funds.</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          <li>
            <a href={CONTACT_MAILTO} className={`${linkClass} break-all`}>
              {CONTACT_EMAIL}
            </a>
          </li>
          <li>
            <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Report an issue<span className="sr-only"> (opens GitHub in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Source<span className="sr-only"> code (opens GitHub in a new tab)</span>
            </a>
          </li>
          <li>© {COPYRIGHT_YEAR} PassPay</li>
        </ul>
      </div>
    </footer>
  );
}
