"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import { PageHeader } from "@/components/AppShell";
import { Modal } from "@/components/ui/modal";
import { todayKey } from "@/lib/readiness";

const EXPORT_KEYS = ["athleteos_profile", "athleteos_quiz_logs", "athleteos_sleep_logs", "athleteos_nutrition_logs"];
const LOG_KEYS = ["athleteos_quiz_logs", "athleteos_sleep_logs", "athleteos_nutrition_logs"];

function Row({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5">
      <div className="max-w-[60ch]">
        <h2 className="font-medium">{title}</h2>
        <p className="meta mt-0.5">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function SettingsPanel() {
  const router = useRouter();
  const { signOut } = useAuthActions();
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [status, setStatus] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/login");
    } catch {
      setSigningOut(false);
      setStatus("Sign out failed. Check your connection and try again.");
    }
  };

  const handleExport = () => {
    const data: Record<string, unknown> = {};
    for (const key of EXPORT_KEYS) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) data[key.replace("athleteos_", "")] = JSON.parse(raw);
      } catch {}
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `athleteos-${todayKey()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Export downloaded.");
  };

  const handleClear = () => {
    try {
      for (const key of Object.keys(localStorage)) {
        if (LOG_KEYS.includes(key) || key.startsWith("quiz_")) localStorage.removeItem(key);
      }
      setStatus("Logs cleared from this browser.");
    } catch {
      setStatus("This browser blocked the change. Nothing was cleared.");
    }
    setConfirmingClear(false);
  };

  return (
    <>
      <PageHeader title="Settings" />
      <div className="panel rows max-w-3xl py-0">
        <Row title="Export your data" description="Download the profile, check-ins, nights and meals saved in this browser as a JSON file.">
          <button onClick={handleExport} className="btn">Export</button>
        </Row>
        <Row title="AI coach and form analysis" description="Uses the OpenRouter key set on the server. There is nothing to configure here.">
          <span className="tag">Set on the server</span>
        </Row>
        <Row title="Sign out" description="Your logs stay in this browser.">
          <button onClick={handleSignOut} disabled={signingOut} className="btn">{signingOut ? "Signing out…" : "Sign out"}</button>
        </Row>
        <Row title="Clear logs from this browser" description="Removes check-ins, nights and meals stored here. Anything already synced to your account stays there.">
          <button onClick={() => setConfirmingClear(true)} className="btn btn-danger">Clear logs</button>
        </Row>
      </div>
      <p role="status" className="mt-4 min-h-5 text-muted">{status}</p>

      <Modal
        open={confirmingClear}
        onClose={() => setConfirmingClear(false)}
        title="Clear logs from this browser?"
        footer={
          <>
            <button onClick={() => setConfirmingClear(false)} className="btn ml-auto">Keep logs</button>
            <button onClick={handleClear} className="btn btn-danger">Clear logs</button>
          </>
        }
      >
        <p className="text-base">Check-ins, nights and meals that haven&apos;t synced will be gone for good. Export first if you want a copy.</p>
      </Modal>
    </>
  );
}
