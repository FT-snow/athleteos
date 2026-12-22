"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import * as Dialog from "@radix-ui/react-dialog";
import { LogOut, Menu, X } from "lucide-react";
import { ViewLink } from "@/components/ViewLink";
import { Wordmark } from "@/components/Wordmark";
import { NAV_GROUPS, VIEWS, type View } from "@/lib/views";
import { cn } from "@/lib/utils";

function NavItem({ view, active, onNavigate }: { view: View; active: boolean; onNavigate?: () => void }) {
  const { label, icon: Icon } = VIEWS[view];
  return (
    <ViewLink
      view={view}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-12 items-center gap-3 rounded-lg px-3 text-base transition-colors hover:bg-raised hover:text-fg lg:h-9 lg:text-sm",
        active ? "bg-active font-medium text-fg" : "text-muted",
      )}
    >
      <Icon className="size-[18px] lg:size-4" strokeWidth={1.5} aria-hidden />
      {label}
    </ViewLink>
  );
}

function Nav({ view, onNavigate }: { view: View; onNavigate?: () => void }) {
  const router = useRouter();
  const { signOut } = useAuthActions();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/login");
    } catch {
      setSigningOut(false);
    }
  };

  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-6">
      {NAV_GROUPS.map((group, i) => (
        <div key={group.label ?? i}>
          {group.label && <p className="mb-1 px-3 text-xs text-faint">{group.label}</p>}
          {group.views.map((v) => (
            <NavItem key={v} view={v} active={v === view} onNavigate={onNavigate} />
          ))}
        </div>
      ))}
      <div className="mt-auto">
        <NavItem view="profile" active={view === "profile"} onNavigate={onNavigate} />
        <NavItem view="settings" active={view === "settings"} onNavigate={onNavigate} />
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex h-12 w-full items-center gap-3 rounded-lg px-3 text-base text-muted transition-colors hover:bg-raised hover:text-fg lg:h-9 lg:text-sm"
        >
          <LogOut className="size-[18px] lg:size-4" strokeWidth={1.5} aria-hidden />
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </nav>
  );
}

export function AppShell({ view, children }: { view: View; children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-dvh lg:pl-56">
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col overflow-y-auto border-r border-rule px-3 py-5 lg:flex">
        <ViewLink view="home" aria-label="Athlete.OS, go to Today" className="mb-6 rounded-lg px-3">
          <Wordmark />
        </ViewLink>
        <Nav view={view} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-rule bg-background px-4 lg:hidden">
        <ViewLink view="home" aria-label="Athlete.OS, go to Today" className="rounded-lg">
          <Wordmark />
        </ViewLink>
        <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <Dialog.Trigger className="btn -mr-1">
            <Menu className="size-4" strokeWidth={1.5} aria-hidden />
            Menu
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Content
              aria-describedby={undefined}
              className="overlay fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background px-4 pb-6"
            >
              <div className="mb-4 flex h-14 shrink-0 items-center justify-between">
                <Dialog.Title className="sr-only">Menu</Dialog.Title>
                <Wordmark />
                <Dialog.Close className="btn -mr-1">
                  <X className="size-4" strokeWidth={1.5} aria-hidden />
                  Close
                </Dialog.Close>
              </div>
              <Nav view={view} onNavigate={() => setMenuOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </header>

      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-6 outline-none sm:px-6 lg:px-8 lg:pt-8">
        {children}
      </main>
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: string; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="title">{title}</h1>
        {description && <p className="mt-1 max-w-[70ch] text-[15px] text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading</span>
      <div className="skeleton mb-6 h-7 w-40" />
      <div className="skeleton mb-4 h-64" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="skeleton h-40" />
        <div className="skeleton h-40" />
        <div className="skeleton h-40" />
      </div>
    </div>
  );
}
