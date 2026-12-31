"use client";

export function evaluatePasswordClient(password: string) {
  const checks = [
    { label: "8+ characters", ok: password.length >= 8 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "Lowercase letter", ok: /[a-z]/.test(password) },
    { label: "Number", ok: /[0-9]/.test(password) },
    { label: "Special character", ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const passed = checks.filter((c) => c.ok).length;
  const pct = Math.round((passed / checks.length) * 100);
  const label =
    passed === 5 ? "Strong" : passed >= 4 ? "Good" : passed >= 2 ? "Fair" : "Weak";
  const color =
    passed === 5
      ? "bg-emerald-500"
      : passed >= 4
        ? "bg-blue-500"
        : passed >= 2
          ? "bg-amber-500"
          : "bg-rose-500";
  return { checks, passed, pct, label, color, valid: passed === 5 };
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const { checks, pct, label, color } = evaluatePasswordClient(password);

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-muted-foreground font-medium">
          Password strength
        </span>
        <span className="font-bold text-foreground">{label}</span>
      </div>
      <div className="h-1.5 w-full bg-border rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {checks.map((c) => (
          <p
            key={c.label}
            className={`text-[11px] flex items-center gap-1 ${
              c.ok
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground"
            }`}
          >
            <span>{c.ok ? "✓" : "○"}</span>
            {c.label}
          </p>
        ))}
      </div>
    </div>
  );
}
