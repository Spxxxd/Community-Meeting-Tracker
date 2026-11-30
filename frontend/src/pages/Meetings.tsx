import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellRing, CalendarPlus, MapPin, Plus, Trash2, Users } from "lucide-react";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut, errMessage } from "@/lib/api";
import type { Meeting, MeetingScope, ReminderLog } from "@/lib/types";
import { useMember } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtDateTime } from "@/lib/format";

type AgendaDraft = { title: string; duration_minutes: string };

const SCOPES: { key: MeetingScope; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "archived", label: "Archived" },
];

export default function Meetings() {
  const member = useMember();
  const isAdmin = member?.role === "admin";
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<MeetingScope>("upcoming");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    location: "",
    scheduled_at: "",
    duration_minutes: "90",
  });
  const [agenda, setAgenda] = useState<AgendaDraft[]>([{ title: "", duration_minutes: "15" }]);

  const q = useQuery({
    queryKey: ["meetings", scope],
    queryFn: () => apiGet<Meeting[]>(`/meetings?scope=${scope}`),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["meetings"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const create = useMutation({
    mutationFn: () =>
      apiPost<Meeting>("/meetings", {
        title: form.title,
        description: form.description,
        location: form.location,
        scheduled_at: new Date(form.scheduled_at).toISOString(),
        duration_minutes: Number(form.duration_minutes) || 60,
        agenda: agenda
          .filter((a) => a.title.trim())
          .map((a) => ({
            title: a.title,
            duration_minutes: a.duration_minutes ? Number(a.duration_minutes) : null,
          })),
      }),
    onSuccess: (m) => {
      toast.success(`“${m.title}” scheduled`);
      setOpen(false);
      setForm({ title: "", description: "", location: "", scheduled_at: "", duration_minutes: "90" });
      setAgenda([{ title: "", duration_minutes: "15" }]);
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const rsvp = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiPut(`/meetings/${id}/attendance`, { status }),
    onSuccess: () => {
      toast.success("RSVP saved");
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const changeStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiPatch<Meeting>(`/meetings/${id}`, { status }),
    onSuccess: () => {
      toast.success("Meeting updated");
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/meetings/${id}`),
    onSuccess: () => {
      toast.success("Meeting deleted");
      invalidate();
    },
    onError: (e) => toast.error(errMessage(e)),
  });

  const remind = useMutation({
    mutationFn: (id: string) => apiPost<ReminderLog>(`/meetings/${id}/remind`),
    onSuccess: (log) => toast.success(`Reminder emailed to ${log.count} attendee${log.count === 1 ? "" : "s"}`),
    onError: (e) => toast.error(errMessage(e)),
  });

  const submit = () => {
    if (!form.title.trim()) return toast.error("Give the meeting a title");
    if (!form.scheduled_at) return toast.error("Pick a date and time");
    create.mutate();
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight" data-testid="meetings-title">
            Meetings
          </h1>
          <p className="text-muted-foreground">
            Schedule assemblies, build the agenda, and keep attendance honest.
          </p>
        </div>
        {isAdmin && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              render={
                <Button data-testid="create-meeting-btn">
                  <CalendarPlus className="size-4" /> Schedule meeting
                </Button>
              }
            />
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Schedule a meeting</DialogTitle>
                <DialogDescription>Set the essentials and draft the agenda.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="meeting-title">Title</Label>
                  <Input
                    id="meeting-title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Monthly Community Assembly"
                    data-testid="meeting-title-input"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="meeting-description">Description</Label>
                  <Textarea
                    id="meeting-description"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="What is this session about?"
                    data-testid="meeting-description-input"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="meeting-when">Date &amp; time</Label>
                    <Input
                      id="meeting-when"
                      type="datetime-local"
                      value={form.scheduled_at}
                      onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                      data-testid="meeting-when-input"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="meeting-duration">Duration (min)</Label>
                    <Input
                      id="meeting-duration"
                      type="number"
                      min={15}
                      value={form.duration_minutes}
                      onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                      data-testid="meeting-duration-input"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="meeting-location">Location</Label>
                  <Input
                    id="meeting-location"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Community Hall, Room 2"
                    data-testid="meeting-location-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Agenda</Label>
                  {agenda.map((a, i) => (
                    <div key={i} className="flex gap-2">
                      <Input
                        value={a.title}
                        onChange={(e) =>
                          setAgenda(agenda.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))
                        }
                        placeholder={`Agenda item ${i + 1}`}
                        data-testid={`agenda-item-input-${i}`}
                      />
                      <Input
                        type="number"
                        min={5}
                        className="w-24"
                        value={a.duration_minutes}
                        onChange={(e) =>
                          setAgenda(
                            agenda.map((x, j) => (j === i ? { ...x, duration_minutes: e.target.value } : x)),
                          )
                        }
                        placeholder="min"
                        data-testid={`agenda-minutes-input-${i}`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setAgenda(agenda.filter((_, j) => j !== i))}
                        disabled={agenda.length === 1}
                        data-testid={`agenda-remove-${i}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setAgenda([...agenda, { title: "", duration_minutes: "15" }])}
                    data-testid="agenda-add-row-btn"
                  >
                    <Plus className="size-4" /> Add agenda item
                  </Button>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)} data-testid="meeting-cancel-btn">
                  Cancel
                </Button>
                <Button onClick={submit} disabled={create.isPending} data-testid="meeting-save-btn">
                  Schedule
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Tabs value={scope} onValueChange={(v) => setScope(v as MeetingScope)}>
        <TabsList data-testid="meetings-scope-tabs">
          {SCOPES.map((s) => (
            <TabsTrigger key={s.key} value={s.key} data-testid={`meetings-tab-${s.key}`}>
              {s.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {q.isError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200" data-testid="meetings-error">
          Could not load meetings just now — the rest of the page still works.
        </p>
      )}
      {q.isPending && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      )}

      <div className="space-y-3" data-testid="meetings-list">
        {q.data?.map((m) => (
          <div
            key={m.id}
            className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-800 dark:bg-slate-900"
            data-testid={`meeting-card-${m.id}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/meetings/${m.id}`}
                    className="font-heading text-lg font-semibold hover:underline"
                    data-testid={`meeting-link-${m.id}`}
                  >
                    {m.title}
                  </Link>
                  <StatusBadge value={m.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {fmtDateTime(m.scheduled_at)} · {m.duration_minutes} min
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="size-3.5" /> {m.location || "Location TBA"}
                </p>
                {m.description && <p className="mt-1 text-sm text-muted-foreground">{m.description}</p>}
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className="flex items-center gap-1 text-sm text-muted-foreground" data-testid={`rsvp-count-${m.id}`}>
                  <Users className="size-4" /> {m.rsvp_going} going
                  {m.rsvp_maybe > 0 ? ` · ${m.rsvp_maybe} maybe` : ""}
                  {m.rsvp_total === 0 ? " · no RSVPs yet" : ""}
                </span>
                {isAdmin && (
                  <span className="flex flex-wrap items-center justify-end gap-2">
                    {m.rsvp_total > 0 && m.status === "scheduled" && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => remind.mutate(m.id)}
                        disabled={remind.isPending}
                        data-testid={`meeting-remind-btn-${m.id}`}
                      >
                        <BellRing className="size-3.5" /> Remind
                      </Button>
                    )}
                    {m.status === "scheduled" && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => changeStatus.mutate({ id: m.id, status: "completed" })}
                        data-testid={`meeting-complete-btn-${m.id}`}
                      >
                        Mark held
                      </Button>
                    )}
                    {m.status !== "archived" && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => changeStatus.mutate({ id: m.id, status: "archived" })}
                        data-testid={`meeting-archive-btn-${m.id}`}
                      >
                        Archive
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="ghost"
                      className="text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-950"
                      onClick={() => remove.mutate(m.id)}
                      data-testid={`meeting-delete-btn-${m.id}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </span>
                )}
              </div>
            </div>
            {m.status === "scheduled" && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <span className="mr-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Your RSVP
                </span>
                {(["going", "maybe", "declined"] as const).map((s) => (
                  <Button
                    key={s}
                    size="xs"
                    variant={s === "going" ? "default" : "outline"}
                    onClick={() => rsvp.mutate({ id: m.id, status: s })}
                    disabled={rsvp.isPending}
                    data-testid={`rsvp-${s}-btn-${m.id}`}
                  >
                    {s === "going" ? "Going" : s === "maybe" ? "Maybe" : "Decline"}
                  </Button>
                ))}
              </div>
            )}
          </div>
        ))}
        {q.data && q.data.length === 0 && !q.isError && (
          <p className="py-12 text-center text-sm text-muted-foreground" data-testid="meetings-empty">
            Nothing here yet — {scope === "upcoming" ? "schedule the next assembly" : "check another tab"}.
          </p>
        )}
      </div>
    </div>
  );
}
