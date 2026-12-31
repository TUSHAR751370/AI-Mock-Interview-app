"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface RoleGuardProps {
  children: React.ReactNode;
  requiredPermission?: string;
  allowedRoles?: string[];
}

export function RoleGuard({
  children,
  requiredPermission,
  allowedRoles,
}: RoleGuardProps) {
  const router = useRouter();
  const { isLoggedIn, isLoading, user, hasPermission, hasRole } = useAuth();

  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.push("/login");
    }
  }, [isLoading, isLoggedIn, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!isLoggedIn) return null;

  const permOk = requiredPermission ? hasPermission(requiredPermission) : true;
  const roleOk =
    allowedRoles && allowedRoles.length > 0 ? hasRole(...allowedRoles) : true;

  if (!permOk || !roleOk) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md p-8 border border-destructive/30 bg-destructive/[0.03] text-center space-y-4">
          <div className="text-4xl">🚫</div>
          <h1 className="text-2xl font-black text-foreground">
            Access Denied (403)
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Your current role (
            <strong className="text-foreground uppercase">
              {user?.role || "student"}
            </strong>
            ) does not have permission to view this page.
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <Link href="/dashboard">
              <Button className="rounded-full bg-gradient-to-r from-primary to-accent text-white font-semibold px-6">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
