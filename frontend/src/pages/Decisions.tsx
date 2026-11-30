import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Gavel, Plus, Trash2 } from "lucide-react";
import { apiDelete, apiGet, apiPatch, apiPost, errMessage } from "@/lib/api";
import type { Decision, DecisionStatus, Impact, Meeting } from "@/lib/types";
import { useMember } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { fmtDate } from "@/lib/format";

const STATUS_LABELS: Record<DecisionStatus, string> = {
  proposed: "Proposed",
  under_review: "Under review",
  approved: "Approved",
  rejected: "Rejected",
  completed: "Completed",
};

const IMPACT_STYLES: Record<Impact, string> = {
  high: "bg-red-50 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-900",
  medium: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-900",
  low: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

export default function Decisions() {
  const member = useMember();
  const isAdmin = member?.role === "admin";
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", impact: "medium", meeting_id: "none" });
  const [editing, setEditing] = useState<Decision | null>(null);
  const [editForm, setEditForm] = useState({
    status: "proposed",
    votes_for: "0",
    votes_against: "0",
    votes_abstain: "0",
    impact: "medium",
    meeting_id: "none",
  });

  const q = useQuery({
    queryKey: ["decisions", "list"],
    queryFn: () => apiGet<Decision[]>("/decisions"),
  });
  const meetingsQ = useQuery({
    queryKey: ["meetings", "all"],
    queryFn: () => apiGet<Meeting[]>("/meetings?scope=all"),
    enabled: isAdmin === true,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["decisions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const create = useMutation({
    mutationFn: () =>
      apiPost<Decision>("/decisions", {
        title: form.title,
        description: form.description,
        impact: form.impact,
        meeting_id: form.meeting_id === "none" ? null : form.meeting_id,
      }),
    onSuccess: () => {
      toast.success("Decision added to the register");
      setCreateOpen(false);
      setForm({ title: "", description: "", impact: "medium", meeting_id: "none" });
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiPatch<Decision>(`/decisions/${id}`, body),
    onSuccess: () => {
      toast.success("Decision updated");
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/decisions/${id}`),
    onSuccess: () => {
      toast.success("Decision removed");
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const openEdit = (d: Decision) => {
    setEditing(d);
    setEditForm({
      status: d.status,
      votes_for: String(d.votes_for),
      votes_against: String(d.votes_against),
      votes_abstain: String(d.votes_abstain),
      impact: d.impact,
      meeting_id: d.meeting_id ?? "none",
    });
  };

  const filtered = (q.data ?? []).filter((d) => statusFilter === "all" || d.status === statusFilter);

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight" data-testid="decisions-title">
            Decision register
          </h1>
          <p className="text-muted-foreground">Every community decision and where it stands.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={(v: string) => setStatusFilter(v)}>
            <SelectTrigger className="w-44" data-testid="decision-status-filter">
              <SelectValue>{(v) => (v === "all" ? "All statuses" : STATUS_LABELS[v as DecisionStatus])}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {(Object.keys(STATUS_LABELS) as DecisionStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isAdmin && (
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger
                render={
                  <Button data-testid="create-decision-btn">
                    <Plus className="size-4" /> New decision
                  </Button>
                }
              />
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Record a decision</DialogTitle>
                  <DialogDescription>New decisions start as proposals.</DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="new-decision-title">Title</Label>
                    <Input
                      id="new-decision-title"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      data-testid="new-decision-title-input"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="new-decision-desc">Summary</Label>
                    <Textarea
                      id="new-decision-desc"
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      data-testid="new-decision-desc-input"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Impact</Label>
                      <Select value={form.impact} onValueChange={(v: string) => setForm({ ...form, impact: v })}>
                        <SelectTrigger data-testid="new-decision-impact-select">
                          <SelectValue>{(v) => (v ? String(v) : "medium")}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Meeting</Label>
                      <Select value={form.meeting_id} onValueChange={(v: string) => setForm({ ...form, meeting_id: v })}>
                        <SelectTrigger data-testid="new-decision-meeting-select">
                          <SelectValue>{(v) => (v === "none" ? "No linked meeting" : "Meeting")}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No linked meeting</SelectItem>
                          {(meetingsQ.data ?? []).map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCreateOpen(false)} data-testid="new-decision-cancel-btn">
                    Cancel
                  </Button>
                  <Button
                    onClick={() => (form.title.trim() ? create.mutate() : toast.error("Give the decision a title"))}
                    disabled={create.isPending}
                    data-testid="new-decision-save-btn"
                  >
                    Add to register
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {q.isPending && <div className="h-64 animate-pulse rounded-xl bg-muted" />}
      {q.isError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200" data-testid="decisions-error">
          Could not load the register just now.
        </p>
      )}

      {q.data && (
        <Card>
          <CardContent>
            {filtered.length ? (
              <Table data-testid="decisions-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Decision</TableHead>
                    <TableHead className="hidden md:table-cell">Meeting</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Votes (F/A/N)</TableHead>
                    <TableHead className="hidden lg:table-cell">Impact</TableHead>
                    {isAdmin && <TableHead className="text-right">Manage</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((d) => (
                    <TableRow key={d.id} data-testid={`decision-row-${d.id}`}>
                      <TableCell>
                        <p className="font-medium">{d.title}</p>
                        {d.description && (
                          <p className="mt-0.5 max-w-md truncate text-xs text-muted-foreground">{d.description}</p>
                        )}
                        {d.decided_at && (
                          <p className="mt-0.5 text-xs text-muted-foreground">Decided {fmtDate(d.decided_at)}</p>
                        )}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {d.meeting_title || "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge value={d.status} />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell font-mono text-sm">
                        {d.votes_for}/{d.votes_against}/{d.votes_abstain}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${IMPACT_STYLES[d.impact]}`}
                        >
                          {d.impact}
                        </span>
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <span className="flex justify-end gap-2">
                            <Button size="xs" variant="outline" onClick={() => openEdit(d)} data-testid={`decision-edit-btn-${d.id}`}>
                              Update
                            </Button>
                            <Button
                              size="xs"
                              variant="ghost"
                              className="text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-950"
                              onClick={() => remove.mutate(d.id)}
                              data-testid={`decision-delete-btn-${d.id}`}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </span>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-12 text-center" data-testid="decisions-empty">
                <Gavel className="mx-auto size-8 text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No decisions match this filter yet.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Edit decision dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update decision</DialogTitle>
            <DialogDescription>{editing?.title}</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={editForm.status}
                  onValueChange={(v: string) => setEditForm({ ...editForm, status: v })}
                >
                  <SelectTrigger data-testid="decision-edit-status-select">
                    <SelectValue>{(v) => STATUS_LABELS[v as DecisionStatus]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(STATUS_LABELS) as DecisionStatus[]).map((s) => (
                      <SelectItem key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {(["votes_for", "votes_against", "votes_abstain"] as const).map((k, i) => (
                  <div key={k} className="space-y-1.5">
                    <Label>{["For", "Against", "Abstain"][i]}</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editForm[k]}
                      onChange={(e) => setEditForm({ ...editForm, [k]: e.target.value })}
                      data-testid={`decision-edit-${k}-input`}
                    />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Impact</Label>
                  <Select value={editForm.impact} onValueChange={(v: string) => setEditForm({ ...editForm, impact: v })}>
                    <SelectTrigger data-testid="decision-edit-impact-select">
                      <SelectValue>{(v) => (v ? String(v) : "medium")}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Meeting</Label>
                  <Select
                    value={editForm.meeting_id}
                    onValueChange={(v: string) => setEditForm({ ...editForm, meeting_id: v })}
                  >
                    <SelectTrigger data-testid="decision-edit-meeting-select">
                      <SelectValue>{(v) => (v === "none" ? "No linked meeting" : "Meeting")}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No linked meeting</SelectItem>
                      {(meetingsQ.data ?? []).map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} data-testid="decision-edit-cancel-btn">
              Cancel
            </Button>
            <Button
              onClick={() =>
                editing &&
                update.mutate({
                  id: editing.id,
                  body: {
                    status: editForm.status,
                    votes_for: Number(editForm.votes_for) || 0,
                    votes_against: Number(editForm.votes_against) || 0,
                    votes_abstain: Number(editForm.votes_abstain) || 0,
                    impact: editForm.impact,
                    meeting_id: editForm.meeting_id === "none" ? null : editForm.meeting_id,
                  },
                })
              }
              disabled={update.isPending}
              data-testid="decision-edit-save-btn"
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
