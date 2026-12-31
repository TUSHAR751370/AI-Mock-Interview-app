"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import axiosInstance from "@/lib/axios";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = useState(
    token ? "Verifying your email address…" : "Missing verification token."
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    axiosInstance
      .post("/api/auth/verify-email", { token })
      .then(({ data }) => {
        if (!cancelled) {
          setStatus("success");
          setMessage(
            data.message || "Email verified successfully! You can now sign in."
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus("error");
          setMessage(
            err?.response?.data?.message ||
              "Invalid or expired verification link."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-secondary px-4 py-8">
      <Card className="w-full max-w-md p-8 border border-border/50 shadow-lg text-center space-y-5">
        {status === "loading" && (
          <>
            <div className="w-10 h-10 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin" />
            <h1 className="text-xl font-bold text-foreground">
              Verifying Email…
            </h1>
            <p className="text-sm text-muted-foreground">{message}</p>
          </>
        )}
        {status === "success" && (
          <>
            <div className="text-4xl">✅</div>
            <h1 className="text-2xl font-bold text-foreground">
              Email Verified!
            </h1>
            <p className="text-sm text-muted-foreground">{message}</p>
            <Link href="/login" className="block">
              <Button className="w-full rounded-full bg-gradient-to-r from-primary to-accent text-white font-semibold">
                Sign In Now →
              </Button>
            </Link>
          </>
        )}
        {status === "error" && (
          <>
            <div className="text-4xl">⚠️</div>
            <h1 className="text-2xl font-bold text-foreground">
              Verification Failed
            </h1>
            <p className="text-sm text-muted-foreground">{message}</p>
            <Link href="/login" className="block">
              <Button variant="outline" className="w-full rounded-full">
                Back to Sign In
              </Button>
            </Link>
          </>
        )}
      </Card>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          Loading…
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
