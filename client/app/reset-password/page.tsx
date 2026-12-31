"use client";

import {
  PasswordStrengthMeter,
  evaluatePasswordClient,
} from "@/components/PasswordStrengthMeter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import axiosInstance from "@/lib/axios";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorList, setErrorList] = useState<string[]>([]);
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setErrorList([]);
    if (!token) {
      setError("Reset token is missing from the link.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!evaluatePasswordClient(newPassword).valid) {
      setError("Password does not meet all security requirements.");
      return;
    }

    try {
      setLoading(true);
      const { data } = await axiosInstance.post("/api/auth/reset-password", {
        token,
        newPassword,
      });
      setSuccess(data.message || "Password reset successful!");
    } catch (err: any) {
      const data = err?.response?.data;
      setError(data?.message || "Invalid or expired reset token.");
      if (Array.isArray(data?.errors)) {
        setErrorList(data.errors);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary px-4 py-8">
      <Card className="w-full max-w-md p-8 border border-border/50 shadow-lg space-y-6">
        <div className="text-center space-y-2">
          <div className="text-3xl">🔑</div>
          <h1 className="text-2xl font-bold text-foreground">
            Create New Password
          </h1>
          <p className="text-sm text-muted-foreground">
            All previous sessions will be revoked after reset
          </p>
        </div>

        {success ? (
          <div className="text-center space-y-4">
            <div className="p-4 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs rounded-xl border border-emerald-500/25">
              ✅ {success}
            </div>
            <Link href="/login" className="block">
              <Button className="w-full rounded-full bg-gradient-to-r from-primary to-accent text-white font-semibold">
                Sign In with New Password
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 bg-destructive/10 text-destructive text-xs rounded-lg border border-destructive/20 space-y-1">
                <p>{error}</p>
                {errorList.length > 0 && (
                  <ul className="list-disc list-inside text-[11px]">
                    {errorList.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold mb-2 text-foreground">
                New Password
              </label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
              <PasswordStrengthMeter password={newPassword} />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 text-foreground">
                Confirm New Password
              </label>
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-gradient-to-r from-primary to-accent text-white font-semibold"
            >
              {loading ? "Updating Password…" : "Reset Password"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          Loading…
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
