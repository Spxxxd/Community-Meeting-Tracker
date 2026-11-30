import { useAuth } from "@clerk/react";
import { useQuery } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { apiGet } from "@/lib/api";
import type { Member } from "@/lib/types";
import AppShell from "@/components/AppShell";

export function useMeQuery(enabled: boolean) {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<Member>("/me"),
    enabled,
    retry: false,
    staleTime: 60_000,
  });
}

function FullLoader() {
  return (
    <div className="grid min-h-svh place-items-center bg-background">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="size-2 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
        Loading Quorum…
      </div>
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const me = useMeQuery(isSignedIn === true);
  if (!isLoaded || (isSignedIn && me.isLoading)) return <FullLoader />;
  if (!isSignedIn) return <Navigate to="/sign-in" replace />;
  return <AppShell member={me.data ?? null}>{children}</AppShell>;
}

// Admin-only pages: the server re-checks the role on every /api call anyway —
// this only keeps non-admins out of the UI.
export function RequireAdminPage({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const me = useMeQuery(isSignedIn === true);
  if (!isLoaded || (isSignedIn && me.isLoading)) return <FullLoader />;
  if (!isSignedIn) return <Navigate to="/sign-in" replace />;
  const member = me.data ?? null;
  if (member && member.role !== "admin") return <Navigate to="/dashboard" replace />;
  return <AppShell member={member}>{children}</AppShell>;
}
