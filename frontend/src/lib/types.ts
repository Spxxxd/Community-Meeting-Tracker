// Hand-written mirrors of the Pydantic models in backend/models/community.py —
// nothing infers across the HTTP boundary, keep both sides in sync in one edit.

export type Role = "admin" | "member";

export interface Member {
  user_id: string;
  name: string;
  email: string;
  role: Role;
  env?: string | null;
  created_at?: string | null;
}

export interface AgendaItem {
  id: string;
  title: string;
  description: string;
  duration_minutes: number | null;
  order: number;
}

export type MeetingStatus = "scheduled" | "completed" | "archived";
export type MeetingScope = "upcoming" | "past" | "archived" | "all";

export interface Meeting {
  id: string;
  title: string;
  description: string;
  location: string;
  scheduled_at: string;
  duration_minutes: number;
  status: MeetingStatus;
  agenda: AgendaItem[];
  rsvp_going: number;
  rsvp_maybe: number;
  rsvp_total: number;
  created_by: string;
  created_by_name: string;
  created_at: string;
}

export type RsvpStatus = "going" | "maybe" | "declined";

export interface Attendance {
  id: string;
  meeting_id: string;
  user_id: string;
  name: string;
  email: string;
  status: RsvpStatus;
  responded_at: string;
}

export interface MeetingDetail {
  meeting: Meeting;
  attendance: Attendance[];
}

export type DecisionStatus = "proposed" | "under_review" | "approved" | "rejected" | "completed";
export type Impact = "high" | "medium" | "low";

export interface Decision {
  id: string;
  meeting_id: string | null;
  meeting_title: string;
  title: string;
  description: string;
  status: DecisionStatus;
  votes_for: number;
  votes_against: number;
  votes_abstain: number;
  impact: Impact;
  decided_at: string | null;
  created_by: string;
  created_by_name: string;
  created_at: string;
}

export type ActionStatus = "open" | "in_progress" | "completed";
export type Priority = "low" | "medium" | "high";

export interface ActionItem {
  id: string;
  meeting_id: string | null;
  meeting_title: string;
  decision_id: string | null;
  decision_title: string;
  title: string;
  description: string;
  assignee_id: string;
  assignee_name: string;
  assignee_email: string;
  due_date: string;
  priority: Priority;
  status: ActionStatus;
  overdue: boolean;
  created_by: string;
  created_by_name: string;
  created_at: string;
}

export interface ReminderLog {
  id: string;
  kind: "meeting" | "action";
  ref_id: string;
  ref_title: string;
  recipients: string[];
  count: number;
  sent_by: string;
  sent_at: string;
}

export interface UsersResponse {
  roles: Role[];
  users: Member[];
}

export interface DashboardStats {
  upcoming_meetings: number;
  open_actions: number;
  overdue_actions: number;
  decisions_pending: number;
  decisions_approved: number;
  my_open_actions: number;
  next_meeting: Meeting | null;
  upcoming: Meeting[];
  attention_actions: ActionItem[];
  recent_decisions: Decision[];
}
