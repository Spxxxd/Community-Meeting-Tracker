import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldCheck, UserRound } from "lucide-react";
import { apiGet, apiPatch, errMessage } from "@/lib/api";
import type { Role, UsersResponse } from "@/lib/types";
import { useMember } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmtDate, initials } from "@/lib/format";

const ROLE_LABELS: Record<Role, string> = { admin: "Admin", member: "Member" };

export default function Users() {
  const me = useMember();
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["users"], queryFn: () => apiGet<UsersResponse>("/users") });

  const setRole = useMutation({
    mutationFn: ({ user_id, role }: { user_id: string; role: string }) =>
      apiPatch<{ user_id: string; role: string }>(`/users/${user_id}/role`, { role }),
    onSuccess: (r) => {
      toast.success(`Role updated to ${ROLE_LABELS[r.role as Role] ?? r.role}`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const users = q.data?.users ?? [];
  const admins = users.filter((u) => u.role === "admin").length;

  return (
    <div className="animate-fade-up space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold tracking-tight" data-testid="users-title">
          Members
        </h1>
        <p className="text-muted-foreground">
          Admins run the meetings and the register; members follow along and update their own
          actions.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <Card size="sm">
          <CardContent className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              <UserRound className="size-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">People</p>
              <p className="font-heading text-2xl font-bold" data-testid="stat-people-count">
                {users.length}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Admins</p>
              <p className="font-heading text-2xl font-bold" data-testid="stat-admins-count">
                {admins}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {q.isPending && <div className="h-64 animate-pulse rounded-xl bg-muted" />}
      {q.isError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200" data-testid="users-error">
          Could not load members just now.
        </p>
      )}

      {q.data && (
        <Card>
          <CardHeader>
            <CardTitle className="font-heading text-lg font-semibold">Community accounts</CardTitle>
          </CardHeader>
          <CardContent>
            <Table data-testid="users-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead className="hidden sm:table-cell">Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="hidden md:table-cell">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.user_id} data-testid={`user-row-${u.user_id}`}>
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <span className="grid size-8 place-items-center rounded-full bg-slate-100 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {initials(u.name, u.email)}
                        </span>
                        <span className="font-medium">
                          {u.name || u.email.split("@")[0]}
                          {me?.user_id === u.user_id && (
                            <Badge variant="secondary" className="ml-2 text-[10px]">
                              you
                            </Badge>
                          )}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                      {u.email || "—"}
                    </TableCell>
                    <TableCell>
                      {q.data!.roles.length > 1 ? (
                        <Select
                          value={u.role}
                          onValueChange={(v: string) => setRole.mutate({ user_id: u.user_id, role: v })}
                          disabled={setRole.isPending}
                        >
                          <SelectTrigger className="w-32" data-testid={`user-role-select-${u.user_id}`}>
                            <SelectValue>{(v) => ROLE_LABELS[v as Role] ?? String(v)}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {q.data!.roles.map((r) => (
                              <SelectItem key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="secondary" className="capitalize">
                          {u.role}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                      {u.created_at ? fmtDate(u.created_at) : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
