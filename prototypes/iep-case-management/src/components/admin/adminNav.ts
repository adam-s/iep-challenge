import {
  LayoutDashboardIcon,
  UsersIcon,
  GraduationCapIcon,
  Building2Icon,
  HeartHandshakeIcon,
  FileTextIcon,
  ClipboardCheckIcon,
  CalendarCheckIcon,
  MailIcon,
  GavelIcon,
  ShieldCheckIcon,
  FilesIcon,
  StampIcon,
  UserCheckIcon,
  EyeIcon,
  HistoryIcon,
  NetworkIcon,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  Icon: typeof LayoutDashboardIcon;
  group?: string;
};

export const ADMIN_NAV: AdminNavItem[] = [
  { href: "/ops", label: "Overview", Icon: LayoutDashboardIcon, group: "Home" },
  { href: "/ops/atlas", label: "Atlas", Icon: NetworkIcon, group: "Home" },

  { href: "/ops/students", label: "Students", Icon: GraduationCapIcon, group: "Directory" },
  { href: "/ops/staff", label: "Staff", Icon: UsersIcon, group: "Directory" },
  { href: "/ops/families", label: "Families", Icon: HeartHandshakeIcon, group: "Directory" },
  { href: "/ops/schools", label: "Schools", Icon: Building2Icon, group: "Directory" },

  { href: "/ops/ieps", label: "IEPs", Icon: FileTextIcon, group: "Workflow" },
  { href: "/ops/evaluations", label: "Evaluations", Icon: ClipboardCheckIcon, group: "Workflow" },
  { href: "/ops/ards", label: "ARDs", Icon: CalendarCheckIcon, group: "Workflow" },
  { href: "/ops/pwns", label: "PWNs", Icon: MailIcon, group: "Workflow" },
  { href: "/ops/discipline", label: "Discipline", Icon: GavelIcon, group: "Workflow" },

  { href: "/ops/section-504", label: "§504 Plans", Icon: ShieldCheckIcon, group: "Compliance" },
  { href: "/ops/records", label: "Records Requests", Icon: FilesIcon, group: "Compliance" },
  { href: "/ops/consents", label: "Consents", Icon: StampIcon, group: "Compliance" },
  { href: "/ops/surrogates", label: "Surrogates", Icon: UserCheckIcon, group: "Compliance" },

  { href: "/ops/rights", label: "Rights Inspector", Icon: EyeIcon, group: "Forensics" },
  { href: "/ops/audit", label: "Audit Log", Icon: HistoryIcon, group: "Forensics" },
];
