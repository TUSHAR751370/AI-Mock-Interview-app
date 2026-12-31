"use client";

import { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { RoleGuard } from "@/components/RoleGuard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type AdminTab = "overview" | "users" | "roles" | "settings";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  isEmailVerified: boolean;
  isLocked: boolean;
  customPermissions: string[];
  revokedPermissions: string[];
  effectivePermissions: string[];
}

interface RoleDef {
  name: string;
  label: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
}

interface PermLabel {
  key: string;
  label: string;
  group: string;
}

interface AuditEntry {
  _id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resource: string;
  status: "allowed" | "denied" | "updated";
  details: string;
  ipMasked: string;
  createdAt: string;
}

interface SystemSettings {
  maintenanceMode: boolean;
  allowRegistrations: boolean;
  arenaEnabled: boolean;
  defaultInterviewQuestions: number;
  maxFailedLoginAttempts: number;
  passwordPolicyDays: number;
}

function AdminControlCenter() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [metrics, setMetrics] = useState<any>(null);
  const [audits, setAudits] = useState<AuditEntry[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [permissionsCatalog, setPermissionsCatalog] = useState<PermLabel[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // New custom role form
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleLabel, setNewRoleLabel] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [newRolePerms, setNewRolePerms] = useState<string[]>([]);

  // Per-user custom/revoked permissions modal
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [grantDraft, setGrantDraft] = useState<string[]>([]);
  const [revokeDraft, setRevokeDraft] = useState<string[]>([]);

  const openPermissionsEditor = (u: AdminUser) => {
    setEditingUser(u);
    setGrantDraft([...(u.customPermissions || [])]);
    setRevokeDraft([...(u.revokedPermissions || [])]);
  };

  const setPermissionMode = (
    permKey: string,
    mode: "default" | "grant" | "revoke"
  ) => {
    setGrantDraft((prev) => prev.filter((p) => p !== permKey));
    setRevokeDraft((prev) => prev.filter((p) => p !== permKey));
    if (mode === "grant") setGrantDraft((prev) => [...prev, permKey]);
    if (mode === "revoke") setRevokeDraft((prev) => [...prev, permKey]);
  };

  const saveUserPermissions = async () => {
    if (!editingUser) return;
    await updateUser(editingUser.id, {
      customPermissions: grantDraft,
      revokedPermissions: revokeDraft,
    });
    setEditingUser(null);
  };

  const loadAll = async () => {
    try {
      setLoading(true);
      setError("");
      const [ovRes, uRes, rRes, sRes] = await Promise.all([
        axiosInstance.get("/api/admin/overview"),
        axiosInstance.get("/api/admin/users"),
        axiosInstance.get("/api/admin/roles"),
        axiosInstance.get("/api/admin/settings"),
      ]);
      setMetrics(ovRes.data.metrics);
      setAudits(ovRes.data.recentAudits || []);
      setUsers(uRes.data.users || []);
      setRoles(rRes.data.roles || []);
      setPermissionsCatalog(rRes.data.permissionsCatalog || []);
      setSettings(sRes.data.settings || null);
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Failed to load admin control center."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateUser = async (id: string, payload: Record<string, any>) => {
    try {
      setError("");
      setNotice("");
      const res = await axiosInstance.patch(`/api/admin/users/${id}`, payload);
      setNotice(res.data.message || "User updated.");
      await loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to update user.");
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError("");
      setNotice("");
      const res = await axiosInstance.post("/api/admin/roles", {
        name: newRoleName,
        label: newRoleLabel,
        description: newRoleDesc,
        permissions: newRolePerms,
      });
      setNotice(res.data.message || "Custom role created.");
      setNewRoleName("");
      setNewRoleLabel("");
      setNewRoleDesc("");
      setNewRolePerms([]);
      await loadAll();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to create role.");
    }
  };

  const handleSaveSettings = async () => {
    if (!settings) return;
    try {
      setError("");
      setNotice("");
      const res = await axiosInstance.patch("/api/admin/settings", settings);
      setNotice(res.data.message || "Settings saved.");
      setSettings(res.data.settings);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to save settings.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
          Administrator Console
        </p>
        <h1 className="text-3xl font-black text-foreground">
          Platform Control Center
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage users, roles, custom permissions, audit logs, and system
          settings.
        </p>
      </div>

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

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "overview", label: "📊 Overview & Audits" },
            { id: "users", label: "👥 Users" },
            { id: "roles", label: "🛡️ Roles & Permissions" },
            { id: "settings", label: "⚙️ System Settings" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all ${
              tab === t.id
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW & AUDITS ── */}
      {tab === "overview" && metrics && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total Users", value: metrics.totalUsers, sub: `${metrics.activeUsers} active · ${metrics.suspendedUsers} suspended` },
              { label: "Completed Interviews", value: metrics.totalInterviews, sub: `Avg score ${metrics.averageInterviewScore}%` },
              { label: "Arena Submissions", value: metrics.arenaAttempts, sub: "Peer challenge entries" },
              { label: "Denied Attempts (403)", value: metrics.deniedAccessAttempts, sub: "Unauthorized access blocked" },
            ].map((stat) => (
              <Card key={stat.label} className="p-5 border border-border/60">
                <p className="text-xs text-muted-foreground font-medium">
                  {stat.label}
                </p>
                <p className="text-3xl font-black text-foreground mt-1">
                  {stat.value}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {stat.sub}
                </p>
              </Card>
            ))}
          </div>

          <Card className="p-5 border border-border/60 space-y-3">
            <p className="text-sm font-bold text-foreground">
              Recent Platform & Security Audit Logs
            </p>
            {audits.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No audit events logged yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-muted-foreground border-b border-border/50 text-left">
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Actor</th>
                      <th className="py-2 pr-3">Action</th>
                      <th className="py-2 pr-3">Details</th>
                      <th className="py-2 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {audits.map((a) => (
                      <tr key={a._id}>
                        <td className="py-2 pr-3">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              a.status === "denied"
                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                                : "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-foreground">
                          {a.actorEmail || "Unknown"}{" "}
                          <span className="text-[10px] text-muted-foreground uppercase">
                            ({a.actorRole})
                          </span>
                        </td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-foreground">
                          {a.action}
                        </td>
                        <td className="py-2 pr-3 text-muted-foreground">
                          {a.details}
                        </td>
                        <td className="py-2 text-right text-muted-foreground whitespace-nowrap">
                          {new Date(a.createdAt).toLocaleString("en-IN", {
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
      )}

      {/* ── USERS MANAGEMENT ── */}
      {tab === "users" && (
        <Card className="p-5 border border-border/60 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-border/50 text-left">
                <th className="py-2 pr-3">User</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Permissions</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-3">
                    <p className="font-bold text-foreground">{u.name}</p>
                    <p className="text-[11px] text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="py-3 pr-3">
                    <select
                      value={u.role}
                      onChange={(e) => updateUser(u.id, { role: e.target.value })}
                      className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground"
                    >
                      {roles.map((r) => (
                        <option key={r.name} value={r.name}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        !u.isActive
                          ? "bg-rose-500/10 text-rose-600"
                          : u.isLocked
                            ? "bg-amber-500/10 text-amber-600"
                            : "bg-emerald-500/10 text-emerald-600"
                      }`}
                    >
                      {!u.isActive ? "Suspended" : u.isLocked ? "Locked" : "Active"}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-muted-foreground">
                    {u.effectivePermissions.length} active
                  </td>
                  <td className="py-3 text-right space-x-2 whitespace-nowrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openPermissionsEditor(u)}
                      className="rounded-full text-[11px] h-7"
                    >
                      Permissions
                    </Button>
                    {u.isLocked && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateUser(u.id, { unlockAccount: true })}
                        className="rounded-full text-[11px] h-7"
                      >
                        Unlock
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => updateUser(u.id, { isActive: !u.isActive })}
                      className={`rounded-full text-[11px] h-7 ${
                        u.isActive
                          ? "text-destructive border-destructive/30"
                          : "text-emerald-600 border-emerald-500/30"
                      }`}
                    >
                      {u.isActive ? "Suspend" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* ── ROLES & CUSTOM PERMISSIONS ── */}
      {tab === "roles" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            {roles.map((r) => (
              <Card key={r.name} className="p-4 border border-border/60 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-foreground">
                    {r.label}{" "}
                    <span className="text-xs font-mono text-muted-foreground">
                      ({r.name})
                    </span>
                  </p>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    {r.isSystem ? "System Role" : "Custom Role"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{r.description}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {r.permissions.map((p) => (
                    <span
                      key={p}
                      className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </Card>
            ))}
          </div>

          <Card className="p-5 border border-border/60 space-y-4 h-fit">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Create Custom Role
              </h3>
              <p className="text-xs text-muted-foreground">
                Extend platform access with custom permission sets without code
                changes.
              </p>
            </div>
            <form onSubmit={handleCreateRole} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Key (e.g. placement_officer)"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  required
                  className="text-xs h-9"
                />
                <Input
                  placeholder="Label (e.g. Placement Officer)"
                  value={newRoleLabel}
                  onChange={(e) => setNewRoleLabel(e.target.value)}
                  required
                  className="text-xs h-9"
                />
              </div>
              <Input
                placeholder="Description"
                value={newRoleDesc}
                onChange={(e) => setNewRoleDesc(e.target.value)}
                className="text-xs h-9"
              />
              <div className="grid sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto p-2 rounded-xl border border-border/50">
                {permissionsCatalog.map((perm) => {
                  const checked = newRolePerms.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className="flex items-center gap-2 text-xs text-foreground cursor-pointer p-1.5 rounded-lg hover:bg-muted/40"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewRolePerms((prev) =>
                            checked
                              ? prev.filter((k) => k !== perm.key)
                              : [...prev, perm.key]
                          )
                        }
                      />
                      <span>{perm.label}</span>
                    </label>
                  );
                })}
              </div>
              <Button
                type="submit"
                className="w-full rounded-full bg-gradient-to-r from-primary to-accent text-white text-xs font-semibold"
              >
                Create Custom Role
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* ── SYSTEM SETTINGS ── */}
      {tab === "settings" && settings && (
        <Card className="p-6 border border-border/60 max-w-2xl space-y-5">
          {[
            {
              key: "allowRegistrations" as const,
              label: "Allow New User Registrations",
              desc: "Disable to temporarily block public sign-ups.",
            },
            {
              key: "arenaEnabled" as const,
              label: "Enable Peer Challenge Arena",
              desc: "Toggle daily/weekly challenge availability.",
            },
            {
              key: "maintenanceMode" as const,
              label: "Maintenance Mode",
              desc: "Flag the platform as undergoing maintenance.",
            },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 pb-4 border-b border-border/40"
            >
              <div>
                <p className="text-sm font-bold text-foreground">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={settings[item.key]}
                onChange={(e) =>
                  setSettings({ ...settings, [item.key]: e.target.checked })
                }
                className="w-4 h-4"
              />
            </div>
          ))}

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Default Questions
              </label>
              <Input
                type="number"
                min={3}
                max={10}
                value={settings.defaultInterviewQuestions}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultInterviewQuestions: Number(e.target.value),
                  })
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Max Failed Logins
              </label>
              <Input
                type="number"
                min={3}
                max={10}
                value={settings.maxFailedLoginAttempts}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maxFailedLoginAttempts: Number(e.target.value),
                  })
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Password Policy (Days)
              </label>
              <Input
                type="number"
                min={30}
                max={365}
                value={settings.passwordPolicyDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    passwordPolicyDays: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <Button
            onClick={handleSaveSettings}
            className="rounded-full bg-gradient-to-r from-primary to-accent text-white text-xs font-semibold px-6"
          >
            Save System Settings
          </Button>
        </Card>
      )}

      {/* Per-User Custom/Revoked Permissions Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingUser(null);
          }}
        >
          <Card className="w-full max-w-2xl p-6 border border-border shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-foreground">
                  Manage Permissions: {editingUser.name}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Role: <strong className="uppercase">{editingUser.role}</strong>{" "}
                  · Override individual permissions using Grant or Revoke
                </p>
              </div>
              <button
                onClick={() => setEditingUser(null)}
                className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm text-muted-foreground"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              {permissionsCatalog.map((perm) => {
                const mode = grantDraft.includes(perm.key)
                  ? "grant"
                  : revokeDraft.includes(perm.key)
                    ? "revoke"
                    : "default";
                const roleBase =
                  roles
                    .find((r) => r.name === editingUser.role)
                    ?.permissions.includes(perm.key) || false;
                return (
                  <div
                    key={perm.key}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl border border-border/50 bg-muted/20"
                  >
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {perm.label}{" "}
                        <span className="text-[10px] text-muted-foreground">
                          ({perm.group} · Role {roleBase ? "ON" : "OFF"})
                        </span>
                      </p>
                      <p className="text-[10px] font-mono text-muted-foreground">
                        {perm.key}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {(["default", "grant", "revoke"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPermissionMode(perm.key, m)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border capitalize transition-colors ${
                            mode === m
                              ? m === "grant"
                                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                                : m === "revoke"
                                  ? "bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-400"
                                  : "bg-primary/10 border-primary/40 text-primary"
                              : "border-border text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border/40">
              <Button
                variant="outline"
                onClick={() => setEditingUser(null)}
                className="rounded-full text-xs"
              >
                Cancel
              </Button>
              <Button
                onClick={saveUserPermissions}
                className="rounded-full bg-gradient-to-r from-primary to-accent text-white text-xs font-semibold px-5"
              >
                Save Permissions
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <RoleGuard requiredPermission="admin:view_analytics">
      <AdminControlCenter />
    </RoleGuard>
  );
}
