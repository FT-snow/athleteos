"use client";

import { useState, useEffect, useRef } from "react";
import { useAuthActions, useConvexAuth } from "@convex-dev/auth/react";
import { BrandVideo } from "@/components/BrandVideo";
import { Wordmark } from "@/components/Wordmark";

type Flow = "signIn" | "signUp";

function describeError(err: unknown, flow: Flow): string {
  const raw = err instanceof Error ? err.message : "";
  if (/network|fetch|offline/i.test(raw)) return "We couldn't reach the server. Check your connection and try again.";
  if (/TooManyFailedAttempts/i.test(raw)) return "Too many attempts. Wait a few minutes, then try again.";
  if (/Invalid password/i.test(raw)) return "Use a password with at least 8 characters.";
  if (/already exists/i.test(raw)) return "An account with this email already exists. Sign in instead.";
  if (flow === "signUp") return "We couldn't create the account. Check your details, or sign in if you already have one.";
  return "We couldn't sign you in. Check your email and password, then try again.";
}

export default function LoginPage() {
  const { signIn } = useAuthActions();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [flow, setFlow] = useState<Flow>("signIn");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const freshSignIn = useRef(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      const isFresh = freshSignIn.current || sessionStorage.getItem("freshSignIn") === "true";
      sessionStorage.removeItem("freshSignIn");
      window.location.href = isFresh ? "/?login=new" : "/";
    }
  }, [isAuthenticated, isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    freshSignIn.current = true;
    try {
      await signIn("password", { email, password, flow });
    } catch (err) {
      freshSignIn.current = false;
      setError(describeError(err, flow));
      setSubmitting(false);
    }
  };

  const isSignIn = flow === "signIn";
  const busy = submitting || isAuthenticated;

  return (
    <main className="grid min-h-dvh grid-rows-[200px_1fr] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-rows-1">
      <div className="relative overflow-hidden bg-surface">
        <BrandVideo className="absolute inset-0 object-[62%_30%] lg:object-[64%_50%]" />
      </div>

      <div className="flex items-start justify-center px-4 py-8 sm:px-8 lg:items-center">
        <div className="w-full max-w-sm">
          <Wordmark className="text-3xl" />
          <h1 className="title mt-8">{isSignIn ? "Sign in" : "Create your account"}</h1>
          <p className="mt-2 text-base text-muted">
            Lifting form, sleep, food and recovery in one daily check-in.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="field-label">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-describedby={error ? "login-error" : undefined}
                className="field"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="password" className="field-label">Password</label>
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-pressed={showPassword}
                  aria-label="Show password"
                  className="-my-2 rounded px-1 py-2 text-sm text-muted hover:text-fg"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignIn ? "current-password" : "new-password"}
                minLength={isSignIn ? undefined : 8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={error ? "login-error" : isSignIn ? undefined : "password-hint"}
                className="field"
              />
              {!isSignIn && <p id="password-hint" className="meta mt-2">At least 8 characters.</p>}
            </div>

            {error && (
              <p id="login-error" role="alert" className="notice notice-bad">{error}</p>
            )}

            <button type="submit" disabled={busy || isLoading} className="btn btn-primary min-h-12 w-full text-base">
              {isAuthenticated ? "Opening your dashboard…" : submitting ? (isSignIn ? "Signing in…" : "Creating account…") : isSignIn ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-muted">
            {isSignIn ? "New to Athlete.OS?" : "Already have an account?"}{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => { setFlow(isSignIn ? "signUp" : "signIn"); setError(""); }}
              className="rounded px-1 py-2 font-medium text-fg underline underline-offset-4 hover:text-accent"
            >
              {isSignIn ? "Create an account" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}
