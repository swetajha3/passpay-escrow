import type { ReactNode } from "react";
import { AppShell } from "./AppShell";

/** Layout for the pages other than the main app (same sidebar, no tabs). */
export function PageShell({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
