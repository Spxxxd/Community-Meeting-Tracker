import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  CalendarDays,
  Gavel,
  ListChecks,
} from "lucide-react";
import { apiGet, apiPost, errMessage } from "@/lib/api";
import type { DashboardStats, ReminderLog } from "@/lib/types";
import { useMember } from "@/components/AppShell";
import { OverdueBadge, StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dueMeta, fmtDateTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

function StatCard({
  icon: Icon,
  label,
  value,
  caption,
  tone,
  testid,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: number;
  caption: string;
  tone: "blue" | "teal" | "red" | "amber";
  testid: string;
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
    teal: "bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300",
    red: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  } as const;
  return (
    <Card
      size="sm"
      className="transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <CardContent className="flex items-start gap-4">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", tones[tone])}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {label}
          </p>
          <p className="font-heading text-3xl font-bold tracking-tight" data-testid={testid}>
            {value}
          </p>
          <p className="truncate text-xs text-muted-foreground">{caption}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const member = useMember();
  const isAdmin = member?.role === "admin";
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => apiGet<DashboardStats>("/dashboard") });

  const remindMeeting = useMutation({
    mutationFn: (id: string) => apiPost<ReminderLog>(`/meetings/${id}/remind`),
    onSuccess: (log) => toast.success(`Reminder emailed to ${log.count} attendee${log.count === 1 ? "" : "s"}`),
    onError: (e) => toast.error(errMessage(e)),
  });

  const stats = q.data;
  const nextMeeting = stats?.next_meeting ?? null;
  const nextMeetingSoon =
    !!nextMeeting &&
    new Date(nextMeeting.scheduled_at).getTime() - Date.now() < 48 * 3600 * 1000;

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight" data-testid="dashboard-title">
            Command centre
          </h1>
          <p className="text-muted-foreground">
            {member ? `Welcome back, ${member.name || member.email}.` : ""} Here is what the
            community needs next.
          </p>
        </div>
      </div>

      {/* Reminder banners */}
      {stats && stats.overdue_actions > 0 && (
        <div
          className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
          data-testid="overdue-banner"
        >
          <AlertTriangle className="size-5 shrink-0" />
          <p className="text-sm font-medium">
            {stats.overdue_actions} action{stats.overdue_actions === 1 ? "" : "s"} overdue — these
            need attention today.
          </p>
          <Link to="/actions" className="ml-auto" data-testid="overdue-banner-link">
            <span className="flex items-center gap-1 text-sm font-semibold underline underline-offset-2">
              Open action tracker <ArrowRight className="size-4" />
            </span>
          </Link>
        </div>
      )}
      {nextMeeting && nextMeetingSoon && (
        <div
          className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
          data-testid="meeting-soon-banner"
        >
          <CalendarClock className="size-5 shrink-0" />
          <p className="text-sm font-medium">
            Next meeting {fmtDateTime(nextMeeting.scheduled_at)} — {nextMeeting.title}
          </p>
          {isAdmin && (
            <Button
              size="xs"
              variant="outline"
              className="ml-auto"
              onClick={() => remindMeeting.mutate(nextMeeting.id)}
              disabled={remindMeeting.isPending || nextMeeting.rsvp_total === 0}
              data-testid="banner-remind-btn"
            >
              <BellRing className="size-3.5" /> Email attendees
            </Button>
          )}
        </div>
      )}

      {/* Stat row */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={CalendarDays}
          label="Upcoming meetings"
          value={stats?.upcoming_meetings ?? 0}
          caption={nextMeeting ? `Next: ${fmtDateTime(nextMeeting.scheduled_at)}` : "Nothing scheduled yet"}
          tone="blue"
          testid="stat-upcoming-meetings"
        />
        <StatCard
          icon={ListChecks}
          label="Open actions"
          value={stats?.open_actions ?? 0}
          caption={`${stats?.my_open_actions ?? 0} assigned to you`}
          tone="teal"
          testid="stat-open-actions"
        />
        <StatCard
          icon={AlertTriangle}
          label="Overdue actions"
          value={stats?.overdue_actions ?? 0}
          caption="past their due date"
          tone="red"
          testid="stat-overdue-actions"
        />
        <StatCard
          icon={Gavel}
          label="Decisions pending"
          value={stats?.decisions_pending ?? 0}
          caption={`${stats?.decisions_approved ?? 0} approved to date`}
          tone="amber"
          testid="stat-pending-decisions"
        />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: upcoming meetings + decision register */}
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-heading text-lg font-semibold">Upcoming meetings</CardTitle>
              <Link
                to="/meetings"
                className="flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline dark:text-blue-400"
                data-testid="dashboard-view-meetings-link"
              >
                All meetings <ArrowRight className="size-4" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {stats?.upcoming.length ? (
                stats.upcoming.map((m) => (
                  <Link
                    key={m.id}
                    to={`/meetings/${m.id}`}
                    className="block rounded-xl border border-slate-200/90 bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-800 dark:bg-slate-900"
                    data-testid={`dashboard-meeting-card-${m.id}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-heading font-semibold">{m.title}</p>
                      <StatusBadge value={m.status} />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {fmtDateTime(m.scheduled_at)} · {m.location || "Location TBA"}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {m.agenda.length} agenda item{m.agenda.length === 1 ? "" : "s"} · {m.rsvp_going} going
                      {m.rsvp_maybe > 0 ? ` · ${m.rsvp_maybe} maybe` : ""}
                    </p>
                  </Link>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground" data-testid="no-upcoming-meetings">
                  No upcoming meetings scheduled — time to call one.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-heading text-lg font-semibold">Decision tracker</CardTitle>
              <Link
                to="/decisions"
                className="flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline dark:text-blue-400"
                data-testid="dashboard-view-decisions-link"
              >
                Decision register <ArrowRight className="size-4" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {stats?.recent_decisions.length ? (
                stats.recent_decisions.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                    data-testid={`dashboard-decision-row-${d.id}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{d.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.meeting_title ? `${d.meeting_title} · ` : ""}
                        {d.votes_for} for · {d.votes_against} against · {d.votes_abstain} abstain
                      </p>
                    </div>
                    <StatusBadge value={d.status} />
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground" data-testid="no-decisions">
                  No decisions recorded yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: actions needing attention */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="font-heading text-lg font-semibold">Needs attention</CardTitle>
              <Link
                to="/actions"
                className="flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline dark:text-blue-400"
                data-testid="dashboard-view-actions-link"
              >
                Tracker <ArrowRight className="size-4" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {stats?.attention_actions.length ? (
                stats.attention_actions.map((a) => {
                  const due = dueMeta(a.due_date);
                  return (
                    <div
                      key={a.id}
                      className="rounded-xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                      data-testid={`attention-action-${a.id}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">{a.title}</p>
                        {a.overdue ? <OverdueBadge /> : <StatusBadge value={a.status} />}
                      </div>
                      <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="grid size-5 place-items-center rounded-full bg-slate-100 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {initials(a.assignee_name, a.assignee_email)}
                        </span>
                        {a.assignee_name || a.assignee_email} ·{" "}
                        <span
                          className={cn(
                            due.tone === "danger" && "font-semibold text-red-700 dark:text-red-400",
                            due.tone === "warning" && "font-semibold text-amber-700 dark:text-amber-400",
                          )}
                        >
                          {due.label}
                        </span>
                      </p>
                    </div>
                  );
                })
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground" data-testid="no-attention-actions">
                  Nothing overdue and nothing due this week. Enjoy the calm.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
