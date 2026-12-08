"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowLeft, ShieldCheck, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, forgotPassword, resetPassword } from "@/lib/api";
import { toast } from "@/lib/toast";

export default function LoginPage() {
  const router = useRouter();
  const [view, setView] = React.useState<"login" | "forgot" | "reset">("login");
  const [email, setEmail] = React.useState("deepanshu.verma@2020technologies.in");
  const [password, setPassword] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [loading, setLoading] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const doLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Enter your email and password");
      return;
    }
    setLoading("credentials");
    setError(null);
    try {
      const session = await login(email, password);
      toast(`Signed in as ${session.user.name}`);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err?.message ?? "Sign in failed");
      toast("Sign in failed", "error");
    } finally {
      setLoading(null);
    }
  };

  const sendOtp = async () => {
    if (!email) {
      setError("Enter your email");
      return;
    }
    setLoading("forgot");
    setError(null);
    try {
      await forgotPassword(email);
      setView("reset");
      toast("OTP sent to your email");
    } catch (err: any) {
      setError(err?.message ?? "Could not send OTP");
      toast("Could not send OTP", "error");
    } finally {
      setLoading(null);
    }
  };

  const doReset = async () => {
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (!otp || !newPassword) {
      setError("Enter the OTP and a new password");
      return;
    }
    setLoading("reset");
    setError(null);
    try {
      const session = await resetPassword(email, otp, newPassword);
      toast(`Signed in as ${session.user.name}`);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err?.message ?? "Reset failed");
      toast("Reset failed", "error");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Left brand panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[#0F172A] p-12 lg:flex">
        <div className="pointer-events-none absolute inset-0 bg-arch-grid-dark [mask-image:radial-gradient(ellipse_at_top_left,black_30%,transparent_75%)]" />
        <div className="pointer-events-none absolute -right-24 top-0 h-[360px] w-[360px] rounded-full bg-indigo-500/25 blur-[110px]" />

        <Link href="/" className="relative flex items-center">
          <img
            src="/2020-logo.png"
            alt="2020Technologies"
            className="h-10 w-auto object-contain brightness-0 invert"
          />
        </Link>

        <div className="relative">
          <h1 className="text-[36px] font-semibold leading-tight tracking-tight text-white">
            HR &amp; payroll that
            <br />
            runs itself.
          </h1>
          <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-slate-400">
            Sign in to manage automated Indian payroll, attendance and statutory
            compliance for your organisation.
          </p>
          <div className="mt-8 flex items-center gap-2 text-[12px] text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" strokeWidth={1.5} />
            SOC 2-aligned · AES-256 · Full audit trail
          </div>
        </div>

        <p className="relative text-[12px] text-slate-500">
          © {new Date().getFullYear()} 2020Technologies
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex w-full flex-col justify-center px-6 py-12 lg:w-1/2 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="flex items-center">
              <img
                src="/2020-logo.png"
                alt="2020Technologies"
                className="h-10 w-auto object-contain"
              />
            </Link>
          </div>

          {view === "login" && (
            <>
              <h2 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">
                Welcome back
              </h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Sign in to your workspace
              </p>

              <form onSubmit={doLogin} className="mt-8 space-y-4">
                <div className="space-y-1.5">
                  <Label>Work email</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="deepanshu.verma@2020technologies.in"
                    autoComplete="email"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label>Password</Label>
                    <button
                      type="button"
                      onClick={() => setView("forgot")}
                      className="text-[11px] font-medium text-accent hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                  />
                </div>

                {error && (
                  <p className="text-[12px] font-medium text-[#B91C1C]">{error}</p>
                )}

                <Button
                  type="submit"
                  disabled={!!loading}
                  className="h-10 w-full bg-[#0F172A] hover:bg-[#1E293B]"
                >
                  {loading === "credentials" ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </>
                  )}
                </Button>
              </form>
            </>
          )}

          {view === "forgot" && (
            <>
              <h2 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">
                Reset password
              </h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Enter your work email to receive a 6-digit OTP.
              </p>

              <div className="mt-8 space-y-4">
                <div className="space-y-1.5">
                  <Label>Work email</Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="deepanshu.verma@2020technologies.in"
                    autoComplete="email"
                  />
                </div>

                {error && (
                  <p className="text-[12px] font-medium text-[#B91C1C]">{error}</p>
                )}

                <Button
                  type="button"
                  onClick={sendOtp}
                  disabled={!!loading}
                  className="h-10 w-full bg-[#0F172A] hover:bg-[#1E293B]"
                >
                  {loading === "forgot" ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  ) : (
                    <>
                      Send Reset OTP
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </>
                  )}
                </Button>

                <button
                  type="button"
                  onClick={() => setView("login")}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Back to sign in
                </button>
              </div>
            </>
          )}

          {view === "reset" && (
            <>
              <h2 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">
                Create new password
              </h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Enter the OTP sent to {email || "your email"} and choose a new
                password.
              </p>

              <div className="mt-8 space-y-4">
                <div className="space-y-1.5">
                  <Label>6-digit OTP</Label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="000000"
                    autoComplete="one-time-code"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>New password</Label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Confirm password</Label>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />
                </div>

                {error && (
                  <p className="text-[12px] font-medium text-[#B91C1C]">{error}</p>
                )}

                <Button
                  type="button"
                  onClick={doReset}
                  disabled={!!loading}
                  className="h-10 w-full bg-[#0F172A] hover:bg-[#1E293B]"
                >
                  {loading === "reset" ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                  ) : (
                    <>
                      Create New Password &amp; Sign In
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </>
                  )}
                </Button>

                <button
                  type="button"
                  onClick={() => setView("forgot")}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Back
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
