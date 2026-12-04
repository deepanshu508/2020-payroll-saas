"use client";

import * as React from "react";
import { apiFetch, getSession, setSession } from "./api";
import type { Payslip } from "./types";

export interface BankDetails {
  bankName: string;
  accountNumber: string;
  ifsc: string;
  accountHolder: string;
}

export interface UserProfile {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: string;
  employeeId: string;
  pan: string;
  uan: string;
  pfNumber: string;
  bank: BankDetails;
  payslips: Payslip[];
}

const STORAGE_KEY = "2020.user.profile";

export const DEFAULT_PROFILE: UserProfile = {
  firstName: "Rajeev",
  lastName: "Sharma",
  email: "Salaryslips@2020technologies.in",
  phone: "+91 98100 11223",
  role: "HR_ADMIN",
  employeeId: "2020-0001",
  pan: "AKXPS2345L",
  uan: "100482913344",
  pfNumber: "HR/DL/2020/0001",
  bank: {
    bankName: "HDFC Bank",
    accountNumber: "XXXX1234",
    ifsc: "HDFC0001234",
    accountHolder: "Rajeev Sharma",
  },
  payslips: [],
};

function readStoredProfile(): UserProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PROFILE, ...parsed, bank: { ...DEFAULT_PROFILE.bank, ...(parsed.bank ?? {}) } };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function persistProfile(profile: UserProfile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota / privacy-mode errors
  }
}

function normalizeProfile(data: any): UserProfile {
  const bank = data?.bank ?? {};
  return {
    ...DEFAULT_PROFILE,
    ...(data ?? {}),
    firstName: data?.firstName || DEFAULT_PROFILE.firstName,
    lastName: data?.lastName || DEFAULT_PROFILE.lastName,
    email: data?.email || DEFAULT_PROFILE.email,
    bank: {
      bankName: bank.bankName || DEFAULT_PROFILE.bank.bankName,
      accountNumber: bank.accountNumber || DEFAULT_PROFILE.bank.accountNumber,
      ifsc: bank.ifsc || DEFAULT_PROFILE.bank.ifsc,
      accountHolder: bank.accountHolder || DEFAULT_PROFILE.bank.accountHolder,
    },
    payslips: Array.isArray(data?.payslips) ? data.payslips : [],
  };
}

export function fullName(profile: UserProfile): string {
  const name = `${profile.firstName} ${profile.lastName}`.trim();
  return name || profile.email || "User";
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

interface UserContextValue {
  profile: UserProfile;
  loading: boolean;
  save: (patch: Partial<UserProfile>) => Promise<UserProfile>;
}

const UserContext = React.createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = React.useState<UserProfile>(() =>
    readStoredProfile()
  );
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ data: any }>("/api/profile")
      .then((res) => {
        const merged = normalizeProfile(res.data);
        if (mounted) {
          setProfile(merged);
          persistProfile(merged);
        }
      })
      .catch(() => {
        // Backend unavailable — keep the locally cached/default profile.
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const save = React.useCallback(
    async (patch: Partial<UserProfile>): Promise<UserProfile> => {
      const body: Record<string, any> = {};
      (["firstName", "lastName", "email", "phone", "pan", "uan", "pfNumber"] as const).forEach(
        (key) => {
          if (patch[key] !== undefined) body[key] = patch[key];
        }
      );
      if (patch.bank) body.bankDetails = patch.bank;

      const res = await apiFetch<{ data: any }>("/api/profile", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      const merged = normalizeProfile({ ...profile, ...(res.data ?? patch) });
      setProfile(merged);
      persistProfile(merged);

      // Keep the session in sync so the header badge reflects the new name.
      const session = getSession();
      if (session) {
        setSession({
          ...session,
          user: {
            ...session.user,
            name: fullName(merged),
            email: merged.email,
          },
        });
      }

      return merged;
    },
    [profile]
  );

  return (
    <UserContext.Provider value={{ profile, loading, save }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser(): UserContextValue {
  const ctx = React.useContext(UserContext);
  if (!ctx) {
    return {
      profile: readStoredProfile(),
      loading: false,
      save: async (patch) => {
        const merged = normalizeProfile({ ...readStoredProfile(), ...patch });
        persistProfile(merged);
        return merged;
      },
    };
  }
  return ctx;
}
