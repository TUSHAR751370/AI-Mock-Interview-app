"use client";
import {
  PasswordStrengthMeter,
  evaluatePasswordClient,
} from "@/components/PasswordStrengthMeter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import React, { useState } from "react";

const page = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const { register, isLoading } = useAuth();
  const [error, setError] = useState("");
  const [errorList, setErrorList] = useState<string[]>([]);
  const [verificationState, setVerificationState] = useState<{
    message: string;
    verificationUrl?: string;
  } | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setErrorList([]);

    const pwdCheck = evaluatePasswordClient(formData.password);
    if (!pwdCheck.valid) {
      setError("Please use a stronger password that meets all requirements.");
      return;
    }

    try {
      const result = await register(
        formData.name,
        formData.email,
        formData.password
      );
      if (result.requiresVerification) {
        setVerificationState({
          message:
            result.message ||
            "Please verify your email address before signing in.",
          verificationUrl: result.verificationUrl,
        });
      }
    } catch (err: any) {
      const data = err?.response?.data;
      setError(
        data?.message || "Failed to create account. Please try again."
      );
      if (Array.isArray(data?.errors)) {
        setErrorList(data.errors);
      }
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
          {verificationState ? (
            <div className="text-center space-y-5">
              <div className="text-4xl">📧</div>
              <h1 className="text-2xl font-bold text-foreground">
                Verify Your Email
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {verificationState.message}
              </p>

              {verificationState.verificationUrl && (
                <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 space-y-2 text-left">
                  <p className="text-[11px] font-semibold text-primary uppercase tracking-wider">
                    Development Verification Link
                  </p>
                  <p className="text-xs text-muted-foreground">
                    SMTP is not configured locally, so you can verify your
                    account directly using the link below:
                  </p>
                  <a
                    href={verificationState.verificationUrl}
                    className="inline-block text-xs font-bold text-primary underline break-all"
                  >
                    Click here to verify email →
                  </a>
                </div>
              )}

              <Link href="/login" className="block">
                <Button className="w-full rounded-full bg-gradient-to-r from-primary to-accent text-white font-semibold">
                  Go to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-8">
                <h1 className="text-3xl font-bold text-foreground mb-2 text-center">
                  Get Started
                </h1>
                <p className="text-center text-muted-foreground">
                  Create your account with enterprise-grade security
                </p>
              </div>

              {error && (
                <div className="mb-6 p-4 bg-destructive/10 text-destructive rounded-lg text-sm border border-destructive/20 space-y-1">
                  <p>{error}</p>
                  {errorList.length > 0 && (
                    <ul className="list-disc list-inside text-xs">
                      {errorList.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="name"
                    className="block text-sm font-semibold mb-2 text-foreground"
                  >
                    Full Name
                  </label>
                  <Input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="John Doe"
                    required
                    className="rounded-lg"
                  />
                </div>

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
                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold mb-2 text-foreground"
                  >
                    Password
                  </label>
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
                  <PasswordStrengthMeter password={formData.password} />
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white font-semibold rounded-full py-2 mt-6"
                >
                  {isLoading ? "Creating Account..." : "Sign Up"}
                </Button>
              </form>

              <div className="mt-6 text-center text-sm">
                <span className="text-muted-foreground">
                  Already have an account?{" "}
                </span>
                <Link
                  href="/login"
                  className="text-primary font-semibold hover:underline"
                >
                  Sign in
                </Link>
              </div>
            </>
          )}
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Protected with email verification, bcrypt (cost 12) & session security
        </p>
      </div>
    </div>
  );
};

export default page;
