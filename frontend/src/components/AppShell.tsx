import { createContext, useContext, useEffect, useRef } from "react";
import { Link, NavLink } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth, UserButton } from "@clerk/react";
import type { ReactNode } from "react";
import {
  Archive,
  CalendarDays,
  Gavel,
  LayoutDashboard,
  ListChecks,
  Users,
} from "@/lib/lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Member } from "@/lib/types";

const MemberContext = createContext<Member | null>(null);

export function useMember(): Member | null {
  return useContext(MemberContext);
}

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/meetings", label: "Meetings", icon: CalendarDays },
  { to: "/decisions", label: "Decisions", icon: Gavel },
  { to: "/actions", label: "Actions", icon: ListChecks },
  { to: "/archive", label: "Archive", icon: Archive },
];

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150 ease-out",
    isActive
      ? "bg-accent text-accent-foreground"
      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
  );
}

export default function AppShell({
  member,
  children,
}: {
  member: Member | null;
  children: ReactNode;
}) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const prevUser = useRef<string | null | undefined>(undefined);

  // Clear react-query's cache when a different person signs in on this browser,
  // so the previous account's data never renders for the next one.
  useEffect(() => {
    if (prevUser.current !== undefined && prevUser.current !== userId) {
      queryClient.clear();
    }
    prevUser.current = userId;
  }, [userId, queryClient]);

  return (
    <MemberContext.Provider value={member}>
      <div className="min-h-svh bg-background text-foreground">
        <header
          data-testid="app-header"
          className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80"
        >
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
            <Link to="/dashboard" className="flex items-center gap-2" data-testid="brand-link">
              <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Gavel className="size-4" />
              </span>
              <span className="font-heading text-lg font-bold tracking-tight">Quorum</span>
              <Badge variant="secondary" className="hidden font-mono text-[10px] uppercase sm:inline-flex">
                community
              </Badge>
            </Link>
            <nav className="ml-4 hidden items-center gap-1 md:flex" data-testid="main-nav">
              {NAV.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={navClass} data-testid={`nav-${to.slice(1)}`}>
                  <Icon className="size-4" />
                  {label}
                </NavLink>
              ))}
              {member?.role === "admin" && (
                <NavLink to="/users" className={navClass} data-testid="nav-users">
                  <Users className="size-4" />
                  Members
                </NavLink>
              )}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              {member && (
                <Badge
                  data-testid="role-badge"
                  variant={member.role === "admin" ? "default" : "secondary"}
                  className="capitalize"
                >
                  {member.role}
                </Badge>
              )}
              <UserButton />
            </div>
          </div>
          <nav
            className="flex gap-1 overflow-x-auto border-t border-slate-200/70 px-3 py-1.5 md:hidden dark:border-slate-800"
            data-testid="mobile-nav"
          >
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={navClass}>
                <Icon className="size-4" />
                {label}
              </NavLink>
            ))}
            {member?.role === "admin" && (
              <NavLink to="/users" className={navClass}>
                <Users className="size-4" />
                Members
              </NavLink>
            )}
          </nav>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
      </div>
    </MemberContext.Provider>
  );
}
