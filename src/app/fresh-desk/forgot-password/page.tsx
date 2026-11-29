
"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess(false);
    setLoading(true);

        const redirectTo =
  `${window.location.origin}/auth/callback?flow=recovery`;

    const { error: resetError } =
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });

    setLoading(false);

    if (resetError) {
      setError("Unable to send the reset email. Please try again later.");
      return;
    }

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
            Reset Your Password
          </h1>

          <p className="mt-2 text-sm text-neutral-600">
            Enter your employee email address to receive a password-reset link.
          </p>

          {success ? (
            <p className="mt-6 text-sm text-green-700" role="status">
              If an account exists for this email address,
              you will receive password-reset instructions shortly.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-medium text-neutral-800"
                >
                  Employee Email
                </label>

                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full rounded-xl border border-[#DAD6DB] bg-white px-4 py-3 text-neutral-900 outline-none focus:border-neutral-500"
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
                {loading ? "Sending..." : "Send Reset Link"}
              </button>
            </form>
          )}

          <Link
            href="/fresh-desk/login"
            className="mt-6 inline-block text-sm font-medium text-neutral-700 underline underline-offset-4"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
