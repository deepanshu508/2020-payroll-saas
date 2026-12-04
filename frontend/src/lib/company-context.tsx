"use client";

import * as React from "react";
import { apiFetch } from "./api";
import {
  CompanyProfile,
  getCompanyProfile,
  persistCompanyProfile,
  withCompanyDefaults,
} from "./company";

interface CompanyContextValue {
  profile: CompanyProfile;
  loading: boolean;
  save: (patch: Partial<CompanyProfile>) => Promise<CompanyProfile>;
}

const CompanyContext = React.createContext<CompanyContextValue | null>(null);

export function CompanyProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = React.useState<CompanyProfile>(() =>
    getCompanyProfile()
  );
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ data: Partial<CompanyProfile> }>("/api/company")
      .then((res) => {
        const merged = withCompanyDefaults(res.data);
        if (mounted) {
          setProfile(merged);
          persistCompanyProfile(merged);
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
    async (patch: Partial<CompanyProfile>): Promise<CompanyProfile> => {
      await apiFetch<{ data: Partial<CompanyProfile> }>("/api/company", {
        method: "PUT",
        body: JSON.stringify(patch),
      });
      const merged = withCompanyDefaults({ ...profile, ...patch });
      setProfile(merged);
      persistCompanyProfile(merged);
      return merged;
    },
    [profile]
  );

  return (
    <CompanyContext.Provider value={{ profile, loading, save }}>
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompany(): CompanyContextValue {
  const ctx = React.useContext(CompanyContext);
  if (!ctx) {
    // Fallback for any component rendered outside the provider (e.g. modals
    // mounted in portals) — still reads persisted values.
    return {
      profile: getCompanyProfile(),
      loading: false,
      save: async (patch) => {
        const merged = { ...getCompanyProfile(), ...patch };
        persistCompanyProfile(merged);
        return merged;
      },
    };
  }
  return ctx;
}
