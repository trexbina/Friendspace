"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SessionUser } from "@/lib/auth";
import { MIN_PASSWORD_LENGTH, passwordProblem } from "@/lib/account";
import { COUNTRIES } from "@/lib/constants";

const inputClass =
  "w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900 outline-none focus:border-[var(--theme-color)] disabled:bg-gray-50 disabled:text-gray-500";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block mb-1.5 text-sm font-semibold text-gray-700">{label}</span>
      {children}
    </label>
  );
}

/** One card with its own Save button and its own result message. */
function SettingsForm({
  title,
  hint,
  button,
  onSave,
  children,
}: {
  title: string;
  hint: string;
  button: string;
  /** Returns the success message, or throws an Error to show. */
  onSave: () => Promise<string>;
  children: React.ReactNode;
}) {
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setResult(null);
    try {
      setResult({ ok: true, text: await onSave() });
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      aria-label={title}
      className="p-5 sm:p-7 rounded-2xl bg-white border border-gray-200 shadow-sm"
    >
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      <p className="mt-0.5 mb-5 text-sm text-gray-500">{hint}</p>
      <div className="space-y-4">{children}</div>
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-full text-sm font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: "var(--theme-color)" }}
        >
          {saving ? "Saving..." : button}
        </button>
        {result && (
          <p
            role={result.ok ? "status" : "alert"}
            className={`text-sm font-medium ${result.ok ? "text-green-700" : "text-red-600"}`}
          >
            {result.text}
          </p>
        )}
      </div>
    </form>
  );
}

async function send(url: string, method: string, body: object) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!data?.success) throw new Error(data?.error || "Could not save. Please try again.");
}

export default function AccountSettings({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [details, setDetails] = useState({
    firstname: user.firstname,
    lastname: user.lastname,
    birthdate: user.birthdate ?? "",
    gender: user.gender ?? "",
    country: user.country ?? "",
  });
  const [email, setEmail] = useState(user.email);
  const [emailPassword, setEmailPassword] = useState("");
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [showPasswords, setShowPasswords] = useState(false);
  const isAdmin = user.role === "admin";
  const passwordType = showPasswords ? "text" : "password";

  const setDetail =
    (key: keyof typeof details) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setDetails({ ...details, [key]: e.target.value });

  const savePassword = async () => {
    const problem = passwordProblem(passwords.next);
    if (problem) throw new Error(problem);
    if (passwords.next !== passwords.confirm) throw new Error("The new passwords do not match.");
    await send("/api/account/password", "POST", {
      currentPassword: passwords.current,
      newPassword: passwords.next,
    });
    setPasswords({ current: "", next: "", confirm: "" });
    return "Password changed. Your other devices are signed out.";
  };

  return (
    <div className="max-w-[720px] mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">Account settings</h1>
        <p className="mt-1 text-gray-600">Your password, email and personal details.</p>
        <Link
          href="/tutorial"
          className="inline-block mt-2 text-sm font-semibold hover:underline"
          style={{ color: "var(--theme-color)" }}
        >
          Watch the tutorial again
        </Link>
      </div>

      <SettingsForm
        title="Password"
        hint={`Use at least ${MIN_PASSWORD_LENGTH} characters. Your other devices will be signed out.`}
        button="Change password"
        onSave={savePassword}
      >
        <input type="hidden" name="username" autoComplete="username" value={user.email} readOnly />
        <Field label="Current password">
          <input
            type={passwordType}
            required
            autoComplete="current-password"
            value={passwords.current}
            onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
            className={inputClass}
          />
        </Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="New password">
            <input
              type={passwordType}
              required
              autoComplete="new-password"
              value={passwords.next}
              onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Type it again">
            <input
              type={passwordType}
              required
              autoComplete="new-password"
              value={passwords.confirm}
              onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
              className={inputClass}
            />
          </Field>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input
            type="checkbox"
            checked={showPasswords}
            onChange={(e) => setShowPasswords(e.target.checked)}
          />
          Show passwords
        </label>
      </SettingsForm>

      {isAdmin ? (
        <section className="p-5 sm:p-7 rounded-2xl bg-white border border-gray-200 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900">Email</h2>
          <p className="mt-1 text-sm text-gray-600">
            You log in with <strong className="break-all">{user.email}</strong>. The admin email is
            fixed.
          </p>
        </section>
      ) : (
        <SettingsForm
          title="Email"
          hint="You log in with this email."
          button="Change email"
          onSave={async () => {
            await send("/api/account/email", "POST", { email, password: emailPassword });
            setEmailPassword("");
            router.refresh();
            return "Email changed. Use it the next time you log in.";
          }}
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Email">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Your password">
              <input
                type="password"
                required
                autoComplete="current-password"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
        </SettingsForm>
      )}

      <SettingsForm
        title="Personal details"
        hint="People see these on your profile."
        button="Save details"
        onSave={async () => {
          await send("/api/account", "PATCH", details);
          router.refresh();
          return "Details saved.";
        }}
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="First name">
            <input
              required
              maxLength={60}
              autoComplete="given-name"
              value={details.firstname}
              onChange={setDetail("firstname")}
              className={inputClass}
            />
          </Field>
          <Field label="Last name">
            <input
              required
              maxLength={60}
              autoComplete="family-name"
              value={details.lastname}
              onChange={setDetail("lastname")}
              className={inputClass}
            />
          </Field>
          <Field label="Birthdate">
            <input
              type="date"
              value={details.birthdate}
              onChange={setDetail("birthdate")}
              className={inputClass}
            />
          </Field>
          <Field label="Gender">
            <select value={details.gender} onChange={setDetail("gender")} className={inputClass}>
              <option value="">Not shown</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </Field>
          <Field label="Country">
            <select value={details.country} onChange={setDetail("country")} className={inputClass}>
              <option value="">Not shown</option>
              {details.country && !COUNTRIES.includes(details.country) && (
                <option>{details.country}</option>
              )}
              {COUNTRIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>
      </SettingsForm>
    </div>
  );
}
