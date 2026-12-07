export interface CompanyProfile {
  companyName: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  pan: string;
  cin: string;
  pfCode: string;
  esicCode: string;
}

const STORAGE_KEY = "2020.company.profile.v2";
const LEGACY_STORAGE_KEY = "2020.company.profile";

// Empty defaults: company details must only ever come from the live backend,
// so no hardcoded demo company data flashes or persists on refresh.
export const DEFAULT_COMPANY: CompanyProfile = {
  companyName: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  gstin: "",
  pan: "",
  cin: "",
  pfCode: "",
  esicCode: "",
};

// Synchronous access to the saved company profile. Kept in localStorage so
// non-React modules (e.g. the PDF generator) can read the latest values too.
export function getCompanyProfile(): CompanyProfile {
  if (typeof window === "undefined") return DEFAULT_COMPANY;
  try {
    // Drop any profile cached by older builds (which baked in hardcoded demo
    // company details) so dummy data never resurfaces.
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COMPANY;
    return { ...DEFAULT_COMPANY, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_COMPANY;
  }
}

export function persistCompanyProfile(profile: CompanyProfile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota / privacy-mode errors
  }
}

// Merge a (possibly partial / empty) profile over the defaults, ignoring
// blank values so an unset backend field never wipes out the demo defaults.
export function withCompanyDefaults(
  data?: Partial<CompanyProfile>
): CompanyProfile {
  const merged = { ...DEFAULT_COMPANY };
  if (!data) return merged;
  for (const key of Object.keys(DEFAULT_COMPANY) as (keyof CompanyProfile)[]) {
    const value = data[key];
    if (typeof value === "string" && value.trim().length > 0) {
      merged[key] = value;
    }
  }
  return merged;
}

export function fullCompanyAddress(profile: CompanyProfile): string {
  const parts = [
    profile.address,
    profile.city,
    profile.state,
    profile.pincode,
  ].filter((part) => part && part.trim().length > 0);
  return parts.join(", ");
}

export const INDIAN_STATES_UTS = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;
