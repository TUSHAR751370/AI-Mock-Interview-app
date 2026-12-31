"use client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import axiosInstance from "@/lib/axios";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import React, { Suspense, useState } from "react";

function LoginForm() {
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");

  const [formData, setFormData] = useState({ email: "", password: "" });
  const { login, isLoading } = useAuth();
  const [error, setError] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendMsg, setResendMsg] = useState("");
  const [devVerifyUrl, setDevVerifyUrl] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNeedsVerification(false);
    setResendMsg("");
    setDevVerifyUrl("");
    try {
      await login(formData.email, formData.password);
    } catch (err: any) {
      const data = err?.response?.data;
      setError(data?.message || "Invalid email or password. Please try again.");
      if (data?.requiresVerification) {
        setNeedsVerification(true);
      }
    }
  };

  const handleResend = async () => {
    try {
      const { data } = await axiosInstance.post("/api/auth/resend-verification", {
        email: formData.email,
      });
      setResendMsg(data.message || "Verification link sent.");
      if (data.verificationUrl) setDevVerifyUrl(data.verificationUrl);
    } catch {
      setResendMsg("Could not resend verification link.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary px-4 py-8">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <div className="w-12 h-12 bg-gradient-to-br from-primary to-accent rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-lg">AI</span>
          </div>
        </div>

        <Card className="p-8 border border-border/50 shadow-lg">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2 text-center">
              Welcome Back
            </h1>
            <p className="text-center text-muted-foreground">
              Sign in to continue your interview practice
            </p>
          </div>

          {reason === "session_revoked" && !error && (
            <div className="mb-6 p-3.5 bg-amber-500/10 text-amber-700 dark:text-amber-400 rounded-lg text-xs border border-amber-500/25">
              ⚠️ Your session ended because you signed in from another device or
              revoked it from the Security Center.
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-destructive/10 text-destructive rounded-lg text-sm border border-destructive/20 space-y-2">
              <p>{error}</p>
              {needsVerification && formData.email && (
                <button
                  type="button"
                  onClick={handleResend}
                  className="text-xs font-semibold underline hover:opacity-80"
                >
                  Resend verification email
                </button>
              )}
            </div>
          )}

          {resendMsg && (
            <div className="mb-6 p-3.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-lg text-xs border border-emerald-500/25 space-y-1.5">
              <p>{resendMsg}</p>
              {devVerifyUrl && (
                <a
                  href={devVerifyUrl}
                  className="inline-block font-semibold underline"
                >
                  Verify Email Now (Dev Link) →
                </a>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold mb-2 text-foreground"
              >
                Email Address
              </label>
              <Input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@example.com"
                required
                className="rounded-lg"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-foreground"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-primary font-medium hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
                className="rounded-lg"
              />
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white font-semibold rounded-full py-2 mt-6"
            >
              {isLoading ? "Signing In..." : "Sign In"}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm">
            <span className="text-muted-foreground">
              Don&apos;t have an account?{" "}
            </span>
            <Link
              href="/register"
              className="text-primary font-semibold hover:underline"
            >
              Create one
            </Link>
          </div>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Protected with account lockout, session control & AES-256 encryption
        </p>
      </div>
    </div>
  );
}

const page = () => (
  <Suspense
    fallback={
      <div className="min-h-screen flex items-center justify-center">
        Loading…
      </div>
    }
  >
    <LoginForm />
  </Suspense>
);

export default page;
