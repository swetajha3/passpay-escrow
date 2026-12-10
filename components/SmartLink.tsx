import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * Page paths use Next's <Link> (client-side navigation). Links with a
 * hash (like "/#escrow") stay plain anchors: the home page's tabs listen
 * for the browser's hashchange event, which <Link> does not fire.
 */
export function SmartLink({ href, ...props }: ComponentProps<"a"> & { href: string }) {
  if (href.includes("#") || href.startsWith("mailto:") || href.startsWith("http")) {
    return <a href={href} {...props} />;
  }
  return <Link href={href} {...props} />;
}
