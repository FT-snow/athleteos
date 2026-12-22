"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { viewHref, type View } from "@/lib/views";

type ViewLinkProps = Omit<React.ComponentProps<typeof Link>, "href"> & { view: View };

export function ViewLink({ view, onClick, ...props }: ViewLinkProps) {
  const pathname = usePathname();
  return (
    <Link
      {...props}
      href={viewHref(view)}
      prefetch={false}
      onClick={(e) => {
        onClick?.(e);
        const plainClick = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
        // All views live on "/", so switching between them needs no server round trip.
        if (pathname === "/" && plainClick && !e.defaultPrevented) {
          e.preventDefault();
          window.history.pushState(null, "", viewHref(view));
          window.scrollTo(0, 0);
        }
      }}
    />
  );
}
