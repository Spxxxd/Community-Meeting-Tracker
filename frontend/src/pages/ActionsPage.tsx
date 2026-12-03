import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellRing, KanbanSquare, List, Pencil, Plus, Trash2 } from "lucide-react";
import { apiDelete, apiGet, apiPatch, apiPost, errMessage } from "@/lib/api";
import type { ActionItem, ActionStatus, Decision, Meeting, Priority, UsersResponse } from "@/lib/types";
import { useMember } from "@/components/AppShell";
import { OverdueBadge, StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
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
import { dueMeta, fmtDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const COLUMNS: { key: ActionStatus; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In progress" },
  { key: "completed", label: "Completed" },
];

const PRIORITY_STYLES: Record<Priority, string> = {
  high: "bg-red-50 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-900",
  medium: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-900",
  low: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const emptyForm = {
  title: "",
  description: "",
  assignee_id: "",
  due_date: "",
  priority: "medium",
  meeting_id: "none",
  decision_id: "none",
};

export default function ActionsPage() {
  const member = useMember();
  const isAdmin = member?.role === "admin";
  const queryClient = useQueryClient();

  const [view, setView] = useState<"board" | "list">("board");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<ActionItem | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);

  const q = useQuery({ queryKey: ["actions", "all"], queryFn: () => apiGet<ActionItem[]>("/actions") });
  const membersQ = useQuery({
    queryKey: ["users"],
    queryFn: () => apiGet<UsersResponse>("/users"),
    enabled: isAdmin === true,
  });
  const meetingsQ = useQuery({
    queryKey: ["meetings", "all"],
    queryFn: () => apiGet<Meeting[]>("/meetings?scope=all"),
    enabled: isAdmin === true,
  });
  const decisionsQ = useQuery({
    queryKey: ["decisions", "list"],
    queryFn: () => apiGet<Decision[]>("/decisions"),
    enabled: isAdmin === true,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["actions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const create = useMutation({
    mutationFn: () =>
      apiPost<ActionItem>("/actions", {
        title: form.title,
        description: form.description,
        assignee_id: form.assignee_id,
        due_date: form.due_date,
        priority: form.priority,
        meeting_id: form.meeting_id === "none" ? null : form.meeting_id,
        decision_id: form.decision_id === "none" ? null : form.decision_id,
      }),
    onSuccess: () => {
      toast.success("Action assigned");
      setCreateOpen(false);
      setForm(emptyForm);
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const patch = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiPatch<ActionItem>(`/actions/${id}`, body),
    onSuccess: () => {
      toast.success("Action updated");
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ActionStatus }) =>
      apiPatch<ActionItem>(`/actions/${id}`, { status }),
    onSuccess: () => invalidate(),
    onError: (e) => toast.error(errMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/actions/${id}`),
    onSuccess: () => {
      toast.success("Action deleted");
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const remind = useMutation({
    mutationFn: (id: string) => apiPost<{ count: number }>(`/actions/${id}/remind`),
    onSuccess: () => toast.success("Reminder emailed to the owner"),
    onError: (e) => toast.error(errMessage(e)),
  });

  const canMove = (a: ActionItem) => isAdmin || a.assignee_id === member?.user_id;

  const openEdit = (a: ActionItem) => {
    setEditing(a);
    setEditForm({
      title: a.title,
      description: a.description,
      assignee_id: a.assignee_id,
      due_date: a.due_date,
      priority: a.priority,
      meeting_id: a.meeting_id ?? "none",
      decision_id: a.decision_id ?? "none",
    });
  };

  const submit = () => {
    if (!form.title.trim()) return toast.error("Give the action a title");
    if (!form.assignee_id) return toast.error("Pick an assignee");
    if (!form.due_date) return toast.error("Pick a due date");
    create.mutate();
  };

  const saveEdit = () => {
    if (!editing) return;
    patch.mutate({
      id: editing.id,
      body: {
        title: editForm.title,
        description: editForm.description,
        assignee_id: editForm.assignee_id,
        due_date: editForm.due_date,
        priority: editForm.priority,
        meeting_id: editForm.meeting_id === "none" ? null : editForm.meeting_id,
        decision_id: editForm.decision_id === "none" ? null : editForm.decision_id,
      },
    });
  };

  const actionCard = (a: ActionItem) => {
    const due = dueMeta(a.due_date);
    const next: ActionStatus | null =
      a.status === "open" ? "in_progress" : a.status === "in_progress" ? "completed" : null;
    return (
      <div
        key={a.id}
        className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-800 dark:bg-slate-900"
        data-testid={`action-card-${a.id}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="font-medium leading-snug">{a.title}</p>
          <span
            className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${PRIORITY_STYLES[a.priority]}`}
          >
            {a.priority}
          </span>
        </div>
        {a.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{a.description}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="grid size-5 place-items-center rounded-full bg-slate-100 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {initials(a.assignee_name, a.assignee_email)}
            </span>
            {a.assignee_name || a.assignee_email}
          </span>
          <span
            className={cn(
              "text-xs",
              due.tone === "danger" && "font-semibold text-red-700 dark:text-red-400",
              due.tone === "warning" && "font-semibold text-amber-700 dark:text-amber-400",
              due.tone === "muted" && "text-muted-foreground",
            )}
            data-testid={`action-due-${a.id}`}
          >
            {fmtDate(a.due_date)} · {due.label}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          {a.overdue ? <OverdueBadge /> : <StatusBadge value={a.status} />}
          {canMove(a) && a.status !== "completed" && next && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => move.mutate({ id: a.id, status: next })}
              disabled={move.isPending}
              data-testid={`action-advance-btn-${a.id}`}
            >
              {next === "in_progress" ? "Start" : "Mark done"}
            </Button>
          )}
          {canMove(a) && a.status === "completed" && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => move.mutate({ id: a.id, status: "open" })}
              disabled={move.isPending}
              data-testid={`action-reopen-btn-${a.id}`}
            >
              Reopen
            </Button>
          )}
          {isAdmin && a.status !== "completed" && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => remind.mutate(a.id)}
              disabled={remind.isPending}
              data-testid={`action-remind-btn-${a.id}`}
            >
              <BellRing className="size-3.5" /> Remind
            </Button>
          )}
          {isAdmin && (
            <>
              <Button size="xs" variant="ghost" onClick={() => openEdit(a)} data-testid={`action-edit-btn-${a.id}`}>
                <Pencil className="size-3.5" />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                className="text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-950"
                onClick={() => remove.mutate(a.id)}
                data-testid={`action-delete-btn-${a.id}`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </>
          )}
        </div>
        {(a.meeting_title || a.decision_title) && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {a.meeting_title ? `From meeting: ${a.meeting_title}` : ""}
            {a.meeting_title && a.decision_title ? " · " : ""}
            {a.decision_title ? `From decision: ${a.decision_title}` : ""}
          </p>
        )}
      </div>
    );
  };

  const formFields = (
    formData: typeof emptyForm,
    setFormData: (f: typeof emptyForm) => void,
    prefix: string,
  ) => (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-title`}>Title</Label>
        <Input
          id={`${prefix}-title`}
          value={formData.title}
          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
          data-testid={`${prefix}-title-input`}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-desc`}>Details</Label>
        <Textarea
          id={`${prefix}-desc`}
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          data-testid={`${prefix}-desc-input`}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Assignee</Label>
          <Select
            value={formData.assignee_id || "none"}
            onValueChange={(v: string) => setFormData({ ...formData, assignee_id: v === "none" ? "" : v })}
          >
            <SelectTrigger data-testid={`${prefix}-assignee-select`}>
              <SelectValue>
                {(v) => {
                  const u = membersQ.data?.users.find((x) => x.user_id === v);
                  return u ? u.name || u.email : "Pick a member";
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {(membersQ.data?.users ?? []).map((u) => (
                <SelectItem key={u.user_id} value={u.user_id}>
                  {u.name || u.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${prefix}-due`}>Due date</Label>
          <Input
            id={`${prefix}-due`}
            type="date"
            value={formData.due_date}
            onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
            data-testid={`${prefix}-due-input`}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Priority</Label>
          <Select value={formData.priority} onValueChange={(v: string) => setFormData({ ...formData, priority: v })}>
            <SelectTrigger data-testid={`${prefix}-priority-select`}>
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
          <Label>Linked meeting</Label>
          <Select value={formData.meeting_id} onValueChange={(v: string) => setFormData({ ...formData, meeting_id: v })}>
            <SelectTrigger data-testid={`${prefix}-meeting-select`}>
              <SelectValue>{(v) => (v === "none" ? "None" : "Meeting")}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              {(meetingsQ.data ?? []).map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Linked decision</Label>
        <Select value={formData.decision_id} onValueChange={(v: string) => setFormData({ ...formData, decision_id: v })}>
          <SelectTrigger data-testid={`${prefix}-decision-select`}>
            <SelectValue>{(v) => (v === "none" ? "None" : "Decision")}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            {(decisionsQ.data ?? []).map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight" data-testid="actions-title">
            Action tracker
          </h1>
          <p className="text-muted-foreground">Who owns what, and when it is due.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={view === "board" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("board")}
            data-testid="actions-board-view-btn"
          >
            <KanbanSquare className="size-4" /> Board
          </Button>
          <Button
            variant={view === "list" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("list")}
            data-testid="actions-list-view-btn"
          >
            <List className="size-4" /> List
          </Button>
          {isAdmin && (
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger
                render={
                  <Button data-testid="create-action-btn">
                    <Plus className="size-4" /> Assign action
                  </Button>
                }
              />
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Assign an action</DialogTitle>
                  <DialogDescription>Owner, deadline and priority — clearly recorded.</DialogDescription>
                </DialogHeader>
                {formFields(form, setForm, "new-action")}
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCreateOpen(false)} data-testid="new-action-cancel-btn">
                    Cancel
                  </Button>
                  <Button onClick={submit} disabled={create.isPending} data-testid="new-action-save-btn">
                    Assign
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {q.isPending && <div className="h-64 animate-pulse rounded-xl bg-muted" />}
      {q.isError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200" data-testid="actions-error">
          Could not load the tracker just now.
        </p>
      )}

      {q.data && view === "board" && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = q.data!.filter((a) => a.status === col.key);
            return (
              <div key={col.key} className="space-y-3" data-testid={`action-column-${col.key}`}>
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    {col.label}
                  </h2>
                  <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs" data-testid={`action-count-${col.key}`}>
                    {items.length}
                  </span>
                </div>
                {items.map(actionCard)}
                {items.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-muted-foreground dark:border-slate-700">
                    Nothing {col.label.toLowerCase()}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {q.data && view === "list" && (
        <div className="space-y-3" data-testid="actions-list">
          {q.data.map(actionCard)}
          {q.data.length === 0 && (
            <p className="py-12 text-center text-sm text-muted-foreground" data-testid="actions-empty">
              No actions assigned yet.
            </p>
          )}
        </div>
      )}

      {/* Edit action dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit action</DialogTitle>
            <DialogDescription>Update the owner, deadline or priority.</DialogDescription>
          </DialogHeader>
          {formFields(editForm, setEditForm, "edit-action")}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} data-testid="edit-action-cancel-btn">
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={patch.isPending} data-testid="edit-action-save-btn">
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
