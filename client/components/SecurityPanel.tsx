"use client";

import { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PasswordStrengthMeter,
  evaluatePasswordClient,
} from "@/components/PasswordStrengthMeter";
import { useAuth } from "@/hooks/useAuth";

interface ActiveSession {
  sessionId: string;
  deviceLabel: string;
  browser: string;
  os: string;
  deviceType: string;
  ipMasked: string;
  createdAt: string;
  lastActiveAt: string;
  isCurrent: boolean;
}

interface LoginEntry {
  status: "success" | "failed" | "locked" | "logout";
  deviceLabel: string;
  ipMasked: string;
  reason: string;
  isSuspicious: boolean;
  timestamp: string;
}

interface SecurityAlert {
  _id: string;
  type: string;
  severity: "low" | "medium" | "high";
  message: string;
  deviceLabel: string;
  ipMasked: string;
  acknowledged: boolean;
  createdAt: string;
}

interface SecurityOverview {
  email: string;
  isEmailVerified: boolean;
  failedLoginAttempts: number;
  lockUntil: string | null;
  passwordChangedAt: string;
  passwordPolicyDays: number;
  passwordAgeDays: number;
  passwordExpired: boolean;
  allowMultipleSessions: boolean;
  activeSessions: ActiveSession[];
  loginHistory: LoginEntry[];
  securityAlerts: SecurityAlert[];
}

const severityStyle = {
  high: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25",
  medium:
    "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
  low: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25",
};

const loginStatusStyle = {
  success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  failed: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  locked: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  logout: "bg-muted text-muted-foreground",
};

export function SecurityPanel() {
  const { logout, loginSecurity, clearLoginSecurity } = useAuth();
  const [data, setData] = useState<SecurityOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Password change form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [changingPwd, setChangingPwd] = useState(false);

  const loadSecurity = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await axiosInstance.get("/api/auth/security");
      setData(res.data);
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Failed to load security center."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSecurity();
  }, []);

  const handleToggleMultiSession = async () => {
    if (!data) return;
    try {
      setNotice("");
      setError("");
      const nextValue = !data.allowMultipleSessions;
      const res = await axiosInstance.patch("/api/auth/security/policy", {
        allowMultipleSessions: nextValue,
      });
      setNotice(res.data.message);
      await loadSecurity();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not update policy.");
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      setNotice("");
      setError("");
      const res = await axiosInstance.delete(`/api/auth/sessions/${sessionId}`);
      if (res.data.revokedCurrent) {
        await logout();
        return;
      }
      setNotice("Session revoked.");
      await loadSecurity();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not revoke session.");
    }
  };

  const handleRevokeOthers = async () => {
    try {
      setNotice("");
      setError("");
      const res = await axiosInstance.post("/api/auth/sessions/revoke-others");
      setNotice(res.data.message);
      await loadSecurity();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not revoke sessions.");
    }
  };

  const handleAckAlert = async (alertId: string) => {
    try {
      await axiosInstance.patch(`/api/auth/alerts/${alertId}/ack`);
      setData((prev) =>
        prev
          ? {
              ...prev,
              securityAlerts: prev.securityAlerts.map((a) =>
                a._id === alertId ? { ...a, acknowledged: true } : a
              ),
            }
          : prev
      );
    } catch {
      // ignore
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!evaluatePasswordClient(newPassword).valid) {
      setError("New password does not meet all security requirements.");
      return;
    }
    try {
      setChangingPwd(true);
      const res = await axiosInstance.post("/api/auth/change-password", {
        currentPassword,
        newPassword,
        revokeOthers,
      });
      setNotice(res.data.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      clearLoginSecurity();
      await loadSecurity();
    } catch (err: any) {
      const resData = err?.response?.data;
      const details =
        Array.isArray(resData?.errors) && resData.errors.length
          ? ` (${resData.errors.join(", ")})`
          : "";
      setError((resData?.message || "Failed to update password.") + details);
    } finally {
      setChangingPwd(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-10 border border-border/50 text-center space-y-3">
        <div className="w-10 h-10 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin" />
        <p className="text-sm font-medium text-foreground">
          Loading Security Center…
        </p>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card className="p-6 border border-destructive/30 bg-destructive/5 text-sm text-destructive">
        {error || "Unable to load security details."}
      </Card>
    );
  }

  const unreadAlerts = data.securityAlerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="space-y-6">
      {loginSecurity?.sessionReplaced && (
        <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-400">
          ⚠️ Your previous session on another device was automatically signed out
          due to your single-device session policy.
        </div>
      )}

      {data.passwordExpired && (
        <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-400 font-medium">
          🔒 Your password is {data.passwordAgeDays} days old and exceeds the{" "}
          {data.passwordPolicyDays}-day update policy. Please update it below.
        </div>
      )}

      {error && (
        <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 px-4 py-3 rounded-xl">
          ⚠️ {error}
        </div>
      )}
      {notice && (
        <div className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-4 py-3 rounded-xl">
          ✅ {notice}
        </div>
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4 border border-border/50">
          <p className="text-[11px] text-muted-foreground font-medium">
            Email Status
          </p>
          <p className="text-base font-black text-foreground mt-1">
            {data.isEmailVerified ? "✅ Verified" : "⚠️ Unverified"}
          </p>
        </Card>
        <Card className="p-4 border border-border/50">
          <p className="text-[11px] text-muted-foreground font-medium">
            Password Age
          </p>
          <p className="text-base font-black text-foreground mt-1">
            {data.passwordAgeDays}d / {data.passwordPolicyDays}d
          </p>
        </Card>
        <Card className="p-4 border border-border/50">
          <p className="text-[11px] text-muted-foreground font-medium">
            Active Sessions
          </p>
          <p className="text-base font-black text-foreground mt-1">
            {data.activeSessions.length} device
            {data.activeSessions.length !== 1 ? "s" : ""}
          </p>
        </Card>
        <Card className="p-4 border border-border/50">
          <p className="text-[11px] text-muted-foreground font-medium">
            Security Alerts
          </p>
          <p className="text-base font-black text-foreground mt-1">
            {unreadAlerts} unread
          </p>
        </Card>
      </div>

      {/* Policy & Active Sessions */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5 border border-border/60 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-foreground">
                💻 Active Sessions
              </h4>
              <p className="text-xs text-muted-foreground">
                Manage devices currently signed into your account
              </p>
            </div>
            {data.activeSessions.length > 1 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRevokeOthers}
                className="rounded-full text-[11px] h-7"
              >
                Sign out others
              </Button>
            )}
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border/40">
            <div>
              <p className="text-xs font-semibold text-foreground">
                Prevent duplicate multi-device logins
              </p>
              <p className="text-[11px] text-muted-foreground">
                {data.allowMultipleSessions
                  ? "Multiple devices can stay signed in simultaneously"
                  : "New login automatically signs out previous devices"}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleMultiSession}
              className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                !data.allowMultipleSessions
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                  : "bg-muted border-border text-muted-foreground"
              }`}
            >
              {!data.allowMultipleSessions ? "Enforced" : "Allow Multi"}
            </button>
          </div>

          <div className="space-y-2">
            {data.activeSessions.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                No tracked sessions yet. Sign in again to activate session
                tracking.
              </p>
            ) : (
              data.activeSessions.map((s) => (
                <div
                  key={s.sessionId}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-border/50 bg-background"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-foreground truncate">
                        {s.deviceLabel}
                      </p>
                      {s.isCurrent && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {s.deviceType} · {s.ipMasked} · Active{" "}
                      {new Date(s.lastActiveAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRevokeSession(s.sessionId)}
                    className="rounded-full text-[11px] h-7 text-destructive border-destructive/30 hover:bg-destructive/5 flex-shrink-0"
                  >
                    Revoke
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Password Update Policy Form */}
        <Card className="p-5 border border-border/60 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-foreground">
              🔑 Update Password
            </h4>
            <p className="text-xs text-muted-foreground">
              Enforces strong password rules & blocks reuse of any previously
              used password
            </p>
          </div>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Current Password
              </label>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="text-xs h-9"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                New Password
              </label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="text-xs h-9"
              />
              <PasswordStrengthMeter password={newPassword} />
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={revokeOthers}
                onChange={(e) => setRevokeOthers(e.target.checked)}
              />
              Sign out all other active devices after changing password
            </label>
            <Button
              type="submit"
              disabled={changingPwd}
              className="rounded-full bg-gradient-to-r from-primary to-accent text-white text-xs font-semibold px-5"
            >
              {changingPwd ? "Updating…" : "Update Password"}
            </Button>
          </form>
        </Card>
      </div>

      {/* Security Alerts */}
      <Card className="p-5 border border-border/60 space-y-3">
        <p className="text-sm font-bold text-foreground">🚨 Security Alerts</p>
        {data.securityAlerts.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No security alerts recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {data.securityAlerts.slice(0, 8).map((alert) => (
              <div
                key={alert._id}
                className={`flex items-start justify-between gap-3 p-3 rounded-xl border text-xs ${
                  alert.acknowledged ? "opacity-60 border-border/40" : severityStyle[alert.severity]
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold uppercase text-[10px]">
                      {alert.severity}
                    </span>
                    <span className="text-foreground font-medium">
                      {alert.message}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {alert.deviceLabel ? `${alert.deviceLabel} · ` : ""}
                    {alert.ipMasked ? `${alert.ipMasked} · ` : ""}
                    {new Date(alert.createdAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                {!alert.acknowledged && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleAckAlert(alert._id)}
                    className="text-[11px] h-6 px-2 flex-shrink-0"
                  >
                    Ack
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Login History */}
      <Card className="p-5 border border-border/60 space-y-3">
        <p className="text-sm font-bold text-foreground">
          🕒 Login Activity History
        </p>
        {data.loginHistory.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No login events logged yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-border/50 text-left">
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Device</th>
                  <th className="py-2 pr-3">IP (Masked)</th>
                  <th className="py-2 pr-3">Details</th>
                  <th className="py-2 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {data.loginHistory.map((entry, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-3">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${loginStatusStyle[entry.status]}`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-foreground">
                      {entry.deviceLabel}
                      {entry.isSuspicious && (
                        <span className="ml-1 text-[10px] text-rose-500 font-semibold">
                          ⚠ Suspicious
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground font-mono text-[11px]">
                      {entry.ipMasked}
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">
                      {entry.reason}
                    </td>
                    <td className="py-2 text-right text-muted-foreground whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
