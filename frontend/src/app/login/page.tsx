"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck, Loader2, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, DEMO_LOGINS } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const doLogin = async (e: string, p: string, label: string) => {
    setLoading(label);
    setError(null);
    try {
      const session = await login(e, p);
      toast(`Signed in as ${session.user.name}`);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err?.message ?? "Sign in failed");
      toast("Sign in failed", "error");
    } finally {
      setLoading(null);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Enter your email and password");
      return;
    }
    doLogin(email, password, "credentials");
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Left brand panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[#0F172A] p-12 lg:flex">
        <div className="pointer-events-none absolute inset-0 bg-arch-grid-dark [mask-image:radial-gradient(ellipse_at_top_left,black_30%,transparent_75%)]" />
        <div className="pointer-events-none absolute -right-24 top-0 h-[360px] w-[360px] rounded-full bg-indigo-500/25 blur-[110px]" />

        <Link href="/" className="relative flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[12px] font-bold text-[#0F172A]">
            20
          </span>
          <span className="text-[15px] font-semibold text-white">
            2020 Technologies
          </span>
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
          © {new Date().getFullYear()} 2020 Technologies
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex w-full flex-col justify-center px-6 py-12 lg:w-1/2 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F172A] text-[12px] font-bold text-white">
                20
              </span>
              <span className="text-[15px] font-semibold text-[#0F172A]">
                2020 Technologies
              </span>
            </Link>
          </div>

          <h2 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">
            Welcome back
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Sign in to your workspace
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <Label>Work email</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@2020technologies.in"
                autoComplete="email"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Password</Label>
                <span className="text-[11px] text-muted-foreground">
                  Demo: demo1234
                </span>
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

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
              One-click demo login
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="space-y-2">
            {DEMO_LOGINS.map((d) => (
              <button
                key={d.role}
                disabled={!!loading}
                onClick={() => doLogin(d.email, d.password, d.role)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-[#F8FAFC] disabled:opacity-60"
                )}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#F1F5F9]">
                  <User className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-[#0F172A]">
                    {d.label}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {d.description}
                  </span>
                </span>
                {loading === d.role ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" strokeWidth={1.5} />
                ) : (
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                )}
              </button>
            ))}
          </div>

          <p className="mt-8 text-center text-[12px] text-muted-foreground">
            Need an account?{" "}
            <Link href="/" className="font-medium text-accent hover:underline">
              Book a demo
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
