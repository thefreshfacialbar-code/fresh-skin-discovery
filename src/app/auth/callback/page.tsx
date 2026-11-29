
"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

export default function AuthCallbackPage() {
  const recoveryRef = useRef<{
  promise: Promise<boolean> | null;
  verified: boolean;
}>({
  promise: null,
  verified: false,
});
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  
useEffect(() => {
  let mounted = true;
  const recovery = recoveryRef.current;

  const { data: listener } = supabase.auth.onAuthStateChange(
    (event) => {
      if (event === "PASSWORD_RECOVERY") {
        recovery.verified = true;
      }

      if (event === "SIGNED_OUT") {
        recovery.verified = false;
        if (mounted) setReady(false);
      }
    }
  );

  if (!recovery.promise) {
    recovery.promise = (async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const flow = params.get("flow");

      if (flow !== "recovery" || !code) {
        throw new Error("Invalid password recovery link.");
      }

      const { data, error } =
        await supabase.auth.exchangeCodeForSession(code);

      if (error || !data.session || !recovery.verified) {
        throw new Error(
          "This password recovery link is invalid or has expired."
        );
      }

      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname
      );

      return true;
    })();
  }

  void recovery.promise
    .then(() => {
      if (mounted) {
        setError("");
        setReady(true);
      }
    })
    .catch((error: unknown) => {
      if (mounted) {
        setError(
          error instanceof Error
            ? error.message
            : "Password recovery verification failed."
        );
      }
    });

  return () => {
  mounted = false;

  if (recovery.promise) {
    void recovery.promise
      .finally(() => {
        listener.subscription.unsubscribe();
      })
      .catch(() => {
        // The verification error is handled above.
      });
  } else {
    listener.subscription.unsubscribe();
  }
};
}, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || loading) return;

    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setReady(false);
    setPassword("");
    setConfirmPassword("");
    setSuccess(true);
  }

  return (
    <main className="min-h-screen bg-[#F7F4F1] px-6 py-16">
      <div className="mx-auto max-w-md">
        <div className="rounded-3xl border border-[#DAD6DB] bg-[#FFFDFC] p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
            Fresh Method
          </p>

          <h1 className="mt-3 text-3xl font-semibold text-neutral-900">
            Create New Password
          </h1>

          {success ? (
            <div className="mt-6 space-y-4">
              <p className="text-sm text-green-700">
                Your password has been updated successfully.
              </p>
              <Link href="/fresh-desk/login" className="text-sm underline">
                Return to Sign In
              </Link>
            </div>
          ) : ready ? (
            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-medium">
                  New Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-[#DAD6DB] bg-white px-4 py-3"
                />
              </div>

              <div>
                <label htmlFor="confirmPassword" className="mb-2 block text-sm font-medium">
                  Confirm New Password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="w-full rounded-xl border border-[#DAD6DB] bg-white px-4 py-3"
                />
              </div>

              {error ? (
                <p className="text-sm text-red-700" role="alert">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-neutral-900 px-5 py-3 font-medium text-white disabled:opacity-60"
              >
                {loading ? "Updating..." : "Update Password"}
              </button>
            </form>
          ) : (
            <p className="mt-6 text-sm text-neutral-600" role="status">
              {error || "Verifying your password recovery link..."}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
