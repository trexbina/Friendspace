"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import {
  GROUP_MAX_ROLES,
  GROUP_PERMISSIONS,
  GROUP_ROLE_NAME_MAX,
  type GroupDetail,
  type GroupPermission,
  type GroupRole,
} from "@/lib/groups";
import { Switch } from "@/components/ui/switch";

const isStandard = (role: GroupRole) => role.id === "admin" || role.id === "member";

/** What every role in the group can do. Only the owner sees this. */
export default function GroupRoles({
  group,
  onSaved,
}: {
  group: GroupDetail;
  onSaved: (group: GroupDetail) => void;
}) {
  const [roles, setRoles] = useState<GroupRole[]>(group.roles);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const changed = JSON.stringify(roles) !== JSON.stringify(group.roles);

  const update = (next: GroupRole[]) => {
    setRoles(next);
    setMessage(null);
  };
  const set = (id: string, patch: Partial<GroupRole>) =>
    update(roles.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const toggle = (role: GroupRole, permission: GroupPermission, on: boolean) =>
    set(role.id, {
      // Keeps the order of the list, so a change that is undone counts as no change.
      can: GROUP_PERMISSIONS.map((p) => p.id).filter((p) =>
        p === permission ? on : role.can.includes(p)
      ),
    });
  const add = () => {
    const id = `r_${Date.now().toString(36)}`;
    // Before Member, which stays last.
    update([...roles.slice(0, -1), { id, name: "", can: ["comment"] }, roles[roles.length - 1]]);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/groups/${group.id}/roles`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roles }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setRoles(data.group.roles);
      onSaved(data.group);
      setMessage({ ok: true, text: "Roles saved." });
    } catch (err) {
      setMessage({ ok: false, text: (err instanceof Error && err.message) || "Could not save the roles." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={save}
      aria-label="Roles"
      className="p-5 sm:p-8 rounded-3xl border border-gray-200 bg-white shadow-sm"
    >
      <h2 className="text-lg font-bold text-gray-900">Roles</h2>
      <p className="mt-1 text-sm text-gray-600">
        Choose what each role can do. New people start as Member. You are the owner, so you can always
        do everything. Give someone a role in the Members tab.
      </p>
      <div className="mt-5 space-y-4">
        {roles.map((role) => (
          <fieldset key={role.id} className="rounded-2xl border border-gray-300">
            <legend className="sr-only">{role.name || "New role"}</legend>
            <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200">
              {isStandard(role) ? (
                <span className="flex-1 text-base font-bold text-gray-900">{role.name}</span>
              ) : (
                <>
                  <input
                    required
                    aria-label="Role name"
                    placeholder="Role name, for example Editor"
                    maxLength={GROUP_ROLE_NAME_MAX}
                    value={role.name}
                    onChange={(e) => set(role.id, { name: e.target.value })}
                    className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-gray-300 text-base font-bold text-gray-900 outline-none focus:border-[var(--theme-color)]"
                  />
                  <button
                    type="button"
                    onClick={() => update(roles.filter((r) => r.id !== role.id))}
                    className="text-sm font-semibold text-red-700 hover:underline cursor-pointer"
                  >
                    Delete role
                  </button>
                </>
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-x-6 px-4 py-2">
              {GROUP_PERMISSIONS.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center justify-between gap-3 py-2 text-sm text-gray-800 cursor-pointer"
                >
                  {p.label}
                  <Switch
                    aria-label={`${role.name || "New role"}: ${p.label}`}
                    checked={role.can.includes(p.id)}
                    onCheckedChange={(on) => toggle(role, p.id, on)}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      {roles.length < GROUP_MAX_ROLES && (
        <button
          type="button"
          onClick={add}
          className="mt-4 inline-flex items-center gap-1.5 h-10 px-5 rounded-full border border-gray-300 text-sm font-semibold text-gray-900 hover:border-gray-500 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add role
        </button>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={saving || !changed}
          className="h-12 px-8 rounded-full text-base font-bold text-white shadow-md hover:opacity-90 cursor-pointer disabled:opacity-60 disabled:cursor-default"
          style={{ backgroundColor: "var(--theme-color)" }}
        >
          {saving ? "Saving..." : "Save roles"}
        </button>
        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={`text-sm font-medium ${message.ok ? "text-green-800" : "text-red-700"}`}
          >
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
