import {
  BarChart3,
  BookOpen,
  Code2,
  Contact,
  Inbox,
  KanbanSquare,
  LayoutDashboard,
  type LucideIcon,
  MessageSquareText,
  Settings,
  TicketCheck,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; hint: string };
export type NavSection = { id: string; label: string; items: NavItem[] };

export const NAV: NavSection[] = [
  {
    id: "insights",
    label: "Insights",
    items: [
      { href: "/overview", label: "Overview", icon: LayoutDashboard, hint: "Today at a glance" },
      { href: "/analytics", label: "Analytics", icon: BarChart3, hint: "Trends and quality" },
    ],
  },
  {
    id: "engage",
    label: "Conversations",
    items: [
      { href: "/inbox", label: "Inbox", icon: Inbox, hint: "Hand-offs and replies" },
      { href: "/playground", label: "Playground", icon: MessageSquareText, hint: "Test the agent" },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    items: [
      { href: "/pipeline", label: "Pipeline", icon: KanbanSquare, hint: "Deals by stage" },
      { href: "/contacts", label: "Contacts", icon: Contact, hint: "Leads and scores" },
      { href: "/tickets", label: "Tickets", icon: TicketCheck, hint: "Issues to resolve" },
    ],
  },
  {
    id: "ai",
    label: "Agent",
    items: [
      { href: "/knowledge", label: "Knowledge", icon: BookOpen, hint: "Documents it answers from" },
      { href: "/widget", label: "Website widget", icon: Code2, hint: "Install and preview" },
      { href: "/settings", label: "Settings", icon: Settings, hint: "Workspace and keys" },
    ],
  },
];

export const ALL_NAV = NAV.flatMap((s) => s.items);
export const findNav = (path: string) => ALL_NAV.find((i) => path.startsWith(i.href));
