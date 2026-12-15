import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Building2,
  User,
  Clock,
  CalendarDays,
  CalendarRange,
  PlayCircle,
  Layers,
  Landmark,
  Receipt,
  Target,
  BarChart3,
  CreditCard,
  Settings,
  ScrollText,
  FileSignature,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ title: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Core HR",
    items: [
      { title: "Onboarding", href: "/onboarding", icon: UserPlus },
      { title: "People", href: "/people", icon: Users },
      { title: "Offer Letter", href: "/offer-letter", icon: ScrollText },
      { title: "Relieving Letter", href: "/relieving-letter", icon: FileSignature },
      { title: "Company Profile", href: "/company", icon: Building2 },
      { title: "My Profile", href: "/my-profile", icon: User },
    ],
  },
  {
    label: "Time & Attendance",
    items: [
      { title: "Attendance", href: "/attendance", icon: Clock },
      { title: "Leave", href: "/leave", icon: CalendarDays },
      { title: "Holiday Calendar", href: "/holidays", icon: CalendarRange },
    ],
  },
  {
    label: "Payroll & Compliance",
    items: [
      { title: "Run Payroll", href: "/payroll", icon: PlayCircle },
      { title: "Salary Structures", href: "/salary-structures", icon: Layers },
      { title: "Statutory & Tax", href: "/statutory", icon: Landmark },
      { title: "Expenses", href: "/expenses", icon: Receipt },
    ],
  },
  {
    label: "Talent & Insights",
    items: [
      { title: "Performance", href: "/performance", icon: Target },
      { title: "Workforce Reports", href: "/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Subscription & Billing", href: "/billing", icon: CreditCard },
      { title: "Audit Logs", href: "/audit-logs", icon: ScrollText },
      { title: "Settings", href: "/settings", icon: Settings },
    ],
  },
];
