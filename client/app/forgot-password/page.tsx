"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import axiosInstance from "@/lib/axios";
import Link from "next/link";
import { useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [emailSent, setEmailSent] = useState<boolean | null>(null);
  const [resetUrl, setResetUrl] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    setEmailSent(null);
    setResetUrl("");
    try {
      const { data } = await axiosInstance.post("/api/auth/forgot-password", {
        email,
      });
      setMessage(
        data.message ||
          "If an account exists, a 15-minute reset link has been sent."
      );
      setEmailSent(typeof data.emailSent === "boolean" ? data.emailSent : null);
      if (data.resetUrl) setResetUrl(data.resetUrl);
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Failed to request password reset."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary px-4 py-8">
      <Card className="w-full max-w-md p-8 border border-border/50 shadow-lg space-y-6">
        <div className="text-center space-y-2">
          <div className="text-3xl">🔐</div>
          <h1 className="text-2xl font-bold text-foreground">Reset Password</h1>
          <p className="text-sm text-muted-foreground">
            Enter your email to receive a time-limited reset token (15 min)
          </p>
        </div>

        {error && (
          <div className="p-3 bg-destructive/10 text-destructive text-xs rounded-lg border border-destructive/20">
            {error}
          </div>
        )}

        {message && (
          <div className="p-4 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs rounded-xl border border-emerald-500/25 space-y-2">
            <p>{emailSent ? "📧 " : ""}{message}</p>
            {resetUrl && (
              <div className="pt-1 space-y-1">
                <p className="text-[11px] text-muted-foreground">
                  Email delivery is not configured yet (add <code>EMAIL_USER</code>{" "}
                  and <code>EMAIL_PASS</code> to <code>server/.env</code>). For
                  local testing, use this link:
                </p>
                <a
                  href={resetUrl}
                  className="inline-block font-bold underline break-all"
                >
                  Open Reset Link (Dev) →
                </a>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold mb-2 text-foreground">
              Email Address
            </label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-gradient-to-r from-primary to-accent text-white font-semibold"
          >
            {loading ? "Generating Link…" : "Send Reset Link"}
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Remember your password?{" "}
          <Link href="/login" className="text-primary font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
