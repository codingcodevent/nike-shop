import { useCallback, useEffect, useState } from "react";
import type { AdminUser, AuditLog, StaffRole } from "@/shared/api/types";
import { AdminSkeleton } from "@/shared/ui/Skeleton";
import { useToast } from "@/shared/ui/Toast";
import { useAdmin } from "@/features/admin/AdminContext";

export function UsersAuditTab() {
  const { adminFetch } = useAdmin();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<"users" | "audit">("users");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [userList, logList] = await Promise.all([
        adminFetch<AdminUser[]>("/api/admin/users"),
        adminFetch<AuditLog[]>("/api/admin/audit-logs?limit=60"),
      ]);
      setUsers(userList);
      setAuditLogs(logList);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load users", "error");
    } finally {
      setLoading(false);
    }
  }, [adminFetch, showToast]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      adminFetch<AdminUser[]>("/api/admin/users"),
      adminFetch<AuditLog[]>("/api/admin/audit-logs?limit=60"),
    ])
      .then(([userList, logList]) => {
        if (cancelled) return;
        setUsers(userList);
        setAuditLogs(logList);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : "Failed to load users", "error");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminFetch, showToast]);

  const handleRoleChange = async (telegramId: number, role: StaffRole) => {
    try {
      const updated = await adminFetch<AdminUser>(`/api/admin/users/${telegramId}/role`, {
        method: "PATCH",
        body: { role },
      });
      setUsers((prev) => prev.map((u) => (u.telegram_id === telegramId ? updated : u)));
      showToast("Rol yangilandi", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Role update failed", "error");
      await loadData();
    }
  };

  if (loading && users.length === 0) return <AdminSkeleton />;

  return (
    <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs">
      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab("users")}
          className={`min-h-10 rounded-full border px-3.5 text-[12.5px] font-bold ${
            subTab === "users"
              ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
              : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
          }`}
        >
          Foydalanuvchilar ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("audit")}
          className={`min-h-10 rounded-full border px-3.5 text-[12.5px] font-bold ${
            subTab === "audit"
              ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
              : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
          }`}
        >
          Audit tarixi
        </button>
      </div>

      {subTab === "users" ? (
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11.5px] font-bold uppercase tracking-wider text-[var(--hint-color)]">
                <th className="px-2.5 py-2.5">Foydalanuvchi</th>
                <th className="px-2.5 py-2.5">Telegram ID</th>
                <th className="px-2.5 py-2.5">Telefon</th>
                <th className="px-2.5 py-2.5">Holat</th>
                <th className="px-2.5 py-2.5">Rol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {users.map((u) => (
                <tr key={u.telegram_id}>
                  <td className="px-2.5 py-2.5">
                    <div className="font-bold">{u.full_name}</div>
                    <div className="text-[11.5px] text-[var(--hint-color)]">
                      {u.username ? `@${u.username}` : "-"}
                    </div>
                  </td>
                  <td className="px-2.5 py-2.5 font-mono text-[12.5px]">{u.telegram_id}</td>
                  <td className="px-2.5 py-2.5">{u.phone_number || "-"}</td>
                  <td className="px-2.5 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        u.is_registered
                          ? "bg-emerald-500/12 text-[var(--success-color)]"
                          : "bg-[var(--secondary-bg)] text-[var(--hint-color)]"
                      }`}
                    >
                      {u.is_registered ? "Ro'yxatda" : "Yangi"}
                    </span>
                  </td>
                  <td className="px-2.5 py-2.5">
                    <select
                      value={u.role}
                      disabled={u.is_locked_by_env}
                      onChange={(e) =>
                        void handleRoleChange(u.telegram_id, e.target.value as StaffRole)
                      }
                      aria-label={`Role for ${u.full_name}`}
                      className="min-h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-2.5 text-[12.5px] font-semibold disabled:opacity-60"
                    >
                      <option value="customer">Xaridor</option>
                      <option value="moderator">Moderator</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11.5px] font-bold uppercase tracking-wider text-[var(--hint-color)]">
                <th className="px-2.5 py-2.5">Vaqt</th>
                <th className="px-2.5 py-2.5">Ijrochi</th>
                <th className="px-2.5 py-2.5">Harakat</th>
                <th className="px-2.5 py-2.5">Obyekt</th>
                <th className="px-2.5 py-2.5">Tafsilot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-2.5 py-2.5 whitespace-nowrap tabular-nums">
                    {l.created_at.slice(0, 16).replace("T", " ")}
                  </td>
                  <td className="px-2.5 py-2.5">
                    <code className="font-mono text-[12px]">{l.actor_telegram_id}</code> (
                    {l.actor_role})
                  </td>
                  <td className="px-2.5 py-2.5 font-bold">{l.action}</td>
                  <td className="px-2.5 py-2.5">
                    {l.entity_type} #{l.entity_id || "-"}
                  </td>
                  <td className="px-2.5 py-2.5 text-[12px] text-[var(--hint-color)]">
                    {l.details ? JSON.stringify(l.details) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
