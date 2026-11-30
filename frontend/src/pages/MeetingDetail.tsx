import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, BellRing, Download, ListPlus, MapPin, Users } from "lucide-react";
import { apiGet, apiPatch, apiPost, apiPut, errMessage } from "@/lib/api";
import type {
  ActionItem,
  Decision,
  Meeting,
  MeetingDetail as MeetingDetailData,
  RsvpStatus,
  UsersResponse,
} from "@/lib/types";
import { useMember } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { dueMeta, fmtDateTime, initials } from "@/lib/format";

export default function MeetingDetail() {
  const { id } = useParams<{ id: string }>();
  const member = useMember();
  const isAdmin = member?.role === "admin";
  const queryClient = useQueryClient();

  const [agendaOpen, setAgendaOpen] = useState(false);
  const [agendaForm, setAgendaForm] = useState({ title: "", description: "", minutes: "" });
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [decisionForm, setDecisionForm] = useState({ title: "", description: "", impact: "medium" });
  const [actionOpen, setActionOpen] = useState(false);
  const [actionForm, setActionForm] = useState({
    title: "",
    description: "",
    assignee_id: "",
    due_date: "",
    priority: "medium",
  });

  const q = useQuery({
    queryKey: ["meeting", id],
    queryFn: () => apiGet<MeetingDetailData>(`/meetings/${id}`),
    enabled: !!id,
  });
  const decisionsQ = useQuery({
    queryKey: ["decisions", "meeting", id],
    queryFn: () => apiGet<Decision[]>(`/decisions?meeting_id=${id}`),
    enabled: !!id,
  });
  const actionsQ = useQuery({
    queryKey: ["actions", "meeting", id],
    queryFn: () => apiGet<ActionItem[]>(`/actions?meeting_id=${id}`),
    enabled: !!id,
  });
  const membersQ = useQuery({
    queryKey: ["users"],
    queryFn: () => apiGet<UsersResponse>("/users"),
    enabled: isAdmin === true,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["meeting", id] });
    queryClient.invalidateQueries({ queryKey: ["decisions"] });
    queryClient.invalidateQueries({ queryKey: ["actions"] });
    queryClient.invalidateQueries({ queryKey: ["meetings"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const rsvp = useMutation({
    mutationFn: (status: RsvpStatus) => apiPut(`/meetings/${id}/attendance`, { status }),
    onSuccess: () => {
      toast.success("RSVP saved");
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const setStatus = useMutation({
    mutationFn: (status: string) => apiPatch<Meeting>(`/meetings/${id}`, { status }),
    onSuccess: () => {
      toast.success("Meeting updated");
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const remind = useMutation({
    mutationFn: () => apiPost<{ count: number }>(`/meetings/${id}/remind`),
    onSuccess: (log) => toast.success(`Reminder emailed to ${log.count} attendee${log.count === 1 ? "" : "s"}`),
    onError: (e) => toast.error(errMessage(e)),
  });

  const addAgenda = useMutation({
    mutationFn: () =>
      apiPost<Meeting>(`/meetings/${id}/agenda`, {
        title: agendaForm.title,
        description: agendaForm.description,
        duration_minutes: agendaForm.minutes ? Number(agendaForm.minutes) : null,
      }),
    onSuccess: () => {
      toast.success("Agenda item added");
      setAgendaOpen(false);
      setAgendaForm({ title: "", description: "", minutes: "" });
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const addDecision = useMutation({
    mutationFn: () =>
      apiPost<Decision>("/decisions", {
        meeting_id: id,
        title: decisionForm.title,
        description: decisionForm.description,
        impact: decisionForm.impact,
      }),
    onSuccess: () => {
      toast.success("Decision recorded");
      setDecisionOpen(false);
      setDecisionForm({ title: "", description: "", impact: "medium" });
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const addAction = useMutation({
    mutationFn: () =>
      apiPost<ActionItem>("/actions", {
        meeting_id: id,
        title: actionForm.title,
        description: actionForm.description,
        assignee_id: actionForm.assignee_id,
        due_date: actionForm.due_date,
        priority: actionForm.priority,
      }),
    onSuccess: () => {
      toast.success("Action assigned");
      setActionOpen(false);
      setActionForm({ title: "", description: "", assignee_id: "", due_date: "", priority: "medium" });
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const downloadMinutes = () => {
    if (!q.data) return;
    const m = q.data.meeting;
    const att = q.data.attendance;
    const lines = [
      `# Minutes — ${m.title}`,
      "",
      `- When: ${fmtDateTime(m.scheduled_at)} (${m.duration_minutes} min)`,
      `- Where: ${m.location || "Location TBA"}`,
      `- Status: ${m.status}`,
      "",
      "## Agenda",
      ...(m.agenda.length
        ? m.agenda.map((a) => `${a.order + 1}. ${a.title}${a.duration_minutes ? ` (${a.duration_minutes} min)` : ""}`)
        : ["- No agenda recorded"]),
      "",
      "## Attendance",
      ...(att.length
        ? att.map((a) => `- ${a.name || a.email} — ${a.status}`)
        : ["- No attendance recorded"]),
      "",
      "## Decisions",
      ...(decisionsQ.data?.length
        ? decisionsQ.data.flatMap((d) => [
            `- ${d.title} — ${d.status} (${d.votes_for} for / ${d.votes_against} against / ${d.votes_abstain} abstain)`,
          ])
        : ["- None"]),
      "",
      "## Action items",
      ...(actionsQ.data?.length
        ? actionsQ.data.map((a) => `- ${a.title} — ${a.assignee_name || a.assignee_email}, due ${a.due_date} — ${a.status}`)
        : ["- None"]),
      "",
      `_Generated by Quorum on ${new Date().toLocaleString()}_`,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `minutes-${m.scheduled_at.slice(0, 10)}.md`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Minutes downloaded");
  };

  if (q.isPending) {
    return (
      <div className="animate-fade-up space-y-4">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (q.isError || !q.data) {
    return (
      <div className="animate-fade-up space-y-4">
        <Link to="/meetings" className="flex items-center gap-1 text-sm text-blue-700 hover:underline dark:text-blue-400" data-testid="back-to-meetings-link">
          <ArrowLeft className="size-4" /> All meetings
        </Link>
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground" data-testid="meeting-not-found">
            This meeting could not be loaded. It may have been deleted, or the connection dropped.
          </CardContent>
        </Card>
      </div>
    );
  }

  const m = q.data.meeting;
  const attendance = q.data.attendance;
  const myRsvp = attendance.find((a) => member && a.user_id === member.user_id)?.status;

  return (
    <div className="animate-fade-up space-y-6">
      <Link
        to="/meetings"
        className="flex items-center gap-1 text-sm text-blue-700 hover:underline dark:text-blue-400"
        data-testid="back-to-meetings-link"
      >
        <ArrowLeft className="size-4" /> All meetings
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-heading text-3xl font-bold tracking-tight" data-testid="meeting-detail-title">
              {m.title}
            </h1>
            <StatusBadge value={m.status} />
          </div>
          <p className="mt-1 text-muted-foreground">
            {fmtDateTime(m.scheduled_at)} · {m.duration_minutes} min
          </p>
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-4" /> {m.location || "Location TBA"}
          </p>
          {m.description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{m.description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {m.status === "scheduled" && (
            <>
              {(["going", "maybe", "declined"] as const).map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={myRsvp === s ? "default" : "outline"}
                  onClick={() => rsvp.mutate(s)}
                  disabled={rsvp.isPending}
                  data-testid={`detail-rsvp-${s}-btn`}
                >
                  {s === "going" ? "Going" : s === "maybe" ? "Maybe" : "Decline"}
                </Button>
              ))}
              {isAdmin && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => remind.mutate()}
                  disabled={remind.isPending || attendance.length === 0}
                  data-testid="detail-remind-btn"
                >
                  <BellRing className="size-4" /> Email attendees
                </Button>
              )}
            </>
          )}
          {isAdmin && m.status === "scheduled" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setStatus.mutate("completed")}
              data-testid="detail-complete-btn"
            >
              Mark held
            </Button>
          )}
          {isAdmin && m.status !== "archived" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setStatus.mutate("archived")}
              data-testid="detail-archive-btn"
            >
              Archive
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={downloadMinutes} data-testid="download-minutes-btn">
            <Download className="size-4" /> Minutes
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Agenda timeline */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-heading text-lg font-semibold">Agenda</CardTitle>
            {isAdmin && (
              <Button size="xs" variant="outline" onClick={() => setAgendaOpen(true)} data-testid="add-agenda-btn">
                <ListPlus className="size-3.5" /> Add item
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {m.agenda.length ? (
              <ol className="relative space-y-6 border-l-2 border-blue-200 pl-6 dark:border-blue-900">
                {m.agenda.map((a) => (
                  <li key={a.id} className="relative" data-testid={`agenda-item-${a.id}`}>
                    <span className="absolute -left-[31px] top-1 size-2.5 rounded-full border-2 border-blue-600 bg-background" />
                    <p className="font-medium">
                      {a.order + 1}. {a.title}
                    </p>
                    {a.description && <p className="text-sm text-muted-foreground">{a.description}</p>}
                    {a.duration_minutes != null && (
                      <p className="mt-1 font-mono text-xs text-muted-foreground">{a.duration_minutes} min</p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground" data-testid="agenda-empty">
                No agenda yet{isAdmin ? " — add the first item" : ""}.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Attendance */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-heading text-lg font-semibold" data-testid="attendance-count">
              <Users className="size-4" /> Attendance
              <span className="ml-auto text-sm font-normal text-muted-foreground">
                {attendance.filter((a) => a.status === "going").length} going · {attendance.length} responded
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {attendance.length ? (
              attendance.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center gap-3 rounded-lg border border-slate-200/90 px-3 py-2 dark:border-slate-800"
                  data-testid={`attendance-row-${a.id}`}
                >
                  <span className="grid size-8 place-items-center rounded-full bg-slate-100 font-mono text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {initials(a.name, a.email)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.name || a.email}</span>
                  <StatusBadge value={a.status} />
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground" data-testid="attendance-empty">
                No RSVPs yet.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Decisions */}
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-heading text-lg font-semibold">Decisions</CardTitle>
            {isAdmin && (
              <Button size="xs" variant="outline" onClick={() => setDecisionOpen(true)} data-testid="add-decision-btn">
                Record decision
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {decisionsQ.data?.length ? (
              decisionsQ.data.map((d) => (
                <div key={d.id} className="rounded-lg border border-slate-200/90 p-3 dark:border-slate-800" data-testid={`meeting-decision-${d.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{d.title}</p>
                    <StatusBadge value={d.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {d.votes_for} for · {d.votes_against} against · {d.votes_abstain} abstain
                  </p>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground" data-testid="meeting-decisions-empty">
                No decisions tied to this meeting.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Actions */}
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-heading text-lg font-semibold">Action items</CardTitle>
            {isAdmin && (
              <Button size="xs" variant="outline" onClick={() => setActionOpen(true)} data-testid="add-action-btn">
                Assign action
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {actionsQ.data?.length ? (
              actionsQ.data.map((a) => {
                const due = dueMeta(a.due_date);
                return (
                  <div key={a.id} className="rounded-lg border border-slate-200/90 p-3 dark:border-slate-800" data-testid={`meeting-action-${a.id}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">{a.title}</p>
                      <StatusBadge value={a.status} pulse={a.overdue} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {a.assignee_name || a.assignee_email} · due {a.due_date} ({due.label})
                    </p>
                  </div>
                );
              })
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground" data-testid="meeting-actions-empty">
                No actions assigned from this meeting.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add agenda dialog */}
      <Dialog open={agendaOpen} onOpenChange={setAgendaOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add agenda item</DialogTitle>
            <DialogDescription>Appended to the end of the agenda.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="agenda-title">Title</Label>
              <Input
                id="agenda-title"
                value={agendaForm.title}
                onChange={(e) => setAgendaForm({ ...agendaForm, title: e.target.value })}
                data-testid="agenda-dialog-title-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agenda-desc">Notes</Label>
              <Textarea
                id="agenda-desc"
                value={agendaForm.description}
                onChange={(e) => setAgendaForm({ ...agendaForm, description: e.target.value })}
                data-testid="agenda-dialog-notes-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agenda-minutes">Minutes</Label>
              <Input
                id="agenda-minutes"
                type="number"
                min={5}
                value={agendaForm.minutes}
                onChange={(e) => setAgendaForm({ ...agendaForm, minutes: e.target.value })}
                data-testid="agenda-dialog-minutes-input"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAgendaOpen(false)} data-testid="agenda-dialog-cancel-btn">
              Cancel
            </Button>
            <Button
              onClick={() => (agendaForm.title.trim() ? addAgenda.mutate() : toast.error("Give the item a title"))}
              disabled={addAgenda.isPending}
              data-testid="agenda-dialog-save-btn"
            >
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add decision dialog */}
      <Dialog open={decisionOpen} onOpenChange={setDecisionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record a decision</DialogTitle>
            <DialogDescription>It starts as a proposal on the register.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="decision-title">Title</Label>
              <Input
                id="decision-title"
                value={decisionForm.title}
                onChange={(e) => setDecisionForm({ ...decisionForm, title: e.target.value })}
                data-testid="decision-dialog-title-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="decision-desc">What was decided</Label>
              <Textarea
                id="decision-desc"
                value={decisionForm.description}
                onChange={(e) => setDecisionForm({ ...decisionForm, description: e.target.value })}
                data-testid="decision-dialog-desc-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Impact</Label>
              <Select value={decisionForm.impact} onValueChange={(v: string) => setDecisionForm({ ...decisionForm, impact: v })}>
                <SelectTrigger data-testid="decision-dialog-impact-select">
                  <SelectValue>{(v) => (v ? String(v) : "medium")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecisionOpen(false)} data-testid="decision-dialog-cancel-btn">
              Cancel
            </Button>
            <Button
              onClick={() => (decisionForm.title.trim() ? addDecision.mutate() : toast.error("Give the decision a title"))}
              disabled={addDecision.isPending}
              data-testid="decision-dialog-save-btn"
            >
              Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add action dialog */}
      <Dialog open={actionOpen} onOpenChange={setActionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign an action</DialogTitle>
            <DialogDescription>Pick an owner and a deadline.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="action-title">Title</Label>
              <Input
                id="action-title"
                value={actionForm.title}
                onChange={(e) => setActionForm({ ...actionForm, title: e.target.value })}
                data-testid="action-dialog-title-input"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="action-desc">Details</Label>
              <Textarea
                id="action-desc"
                value={actionForm.description}
                onChange={(e) => setActionForm({ ...actionForm, description: e.target.value })}
                data-testid="action-dialog-desc-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Assignee</Label>
                <Select
                  value={actionForm.assignee_id || "none"}
                  onValueChange={(v: string) => setActionForm({ ...actionForm, assignee_id: v === "none" ? "" : v })}
                >
                  <SelectTrigger data-testid="action-dialog-assignee-select">
                    <SelectValue>{(v) => {
                      const u = membersQ.data?.users.find((x) => x.user_id === v);
                      return u ? u.name || u.email : "Pick a member";
                    }}</SelectValue>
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
                <Label htmlFor="action-due">Due date</Label>
                <Input
                  id="action-due"
                  type="date"
                  value={actionForm.due_date}
                  onChange={(e) => setActionForm({ ...actionForm, due_date: e.target.value })}
                  data-testid="action-dialog-due-input"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={actionForm.priority} onValueChange={(v: string) => setActionForm({ ...actionForm, priority: v })}>
                <SelectTrigger data-testid="action-dialog-priority-select">
                  <SelectValue>{(v) => (v ? String(v) : "medium")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionOpen(false)} data-testid="action-dialog-cancel-btn">
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!actionForm.title.trim()) return toast.error("Give the action a title");
                if (!actionForm.assignee_id) return toast.error("Pick an assignee");
                if (!actionForm.due_date) return toast.error("Pick a due date");
                addAction.mutate();
              }}
              disabled={addAction.isPending}
              data-testid="action-dialog-save-btn"
            >
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
