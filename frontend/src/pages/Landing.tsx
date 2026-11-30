import { Link } from "react-router-dom";
import { useAuth } from "@clerk/react";
import {
  Archive,
  ArrowRight,
  BellRing,
  CalendarDays,
  ClipboardCheck,
  Gavel,
  ListChecks,
  Vote,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

const HERO =
  "https://images.unsplash.com/photo-1515187029135-18ee286d815b?crop=entropy&cs=srgb&fm=jpg&q=85";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Meeting scheduling",
    text: "Plan assemblies with a date, location and duration — upcoming and past meetings stay tidy on one calendar.",
  },
  {
    icon: ClipboardCheck,
    title: "Agenda builder",
    text: "Structure every meeting as an ordered agenda with per-item time boxes, so discussions stay on track.",
  },
  {
    icon: ListChecks,
    title: "Attendance & RSVP",
    text: "Members RSVP going, maybe or declined; quorum counts are visible before the session starts.",
  },
  {
    icon: Vote,
    title: "Decision register",
    text: "Record proposals, votes and outcomes — follow each decision from proposed to completed.",
  },
  {
    icon: BellRing,
    title: "Reminders",
    text: "The dashboard flags overdue actions and imminent meetings, and email reminders go out to the right people.",
  },
  {
    icon: Archive,
    title: "Archive & minutes",
    text: "Closed meetings move to a searchable archive with exported minutes, votes and follow-ups.",
  },
];

const STEPS = [
  { label: "Proposed", text: "A member raises an idea on the agenda" },
  { label: "Under review", text: "The council discusses and refines it" },
  { label: "Approved", text: "The vote lands and the decision is recorded" },
  { label: "Actions assigned", text: "Owners and deadlines are locked in" },
  { label: "Completed", text: "Progress is tracked to the finish line" },
];

export default function Landing() {
  const { isLoaded, isSignedIn } = useAuth();
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header
        data-testid="landing-header"
        className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80"
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Gavel className="size-4" />
            </span>
            <span className="font-heading text-lg font-bold tracking-tight">Quorum</span>
          </div>
          <div className="flex items-center gap-2">
            {isLoaded && isSignedIn ? (
              <Link
                to="/dashboard"
                className={buttonVariants({ size: "sm" })}
                data-testid="landing-open-dashboard-btn"
              >
                Open dashboard <ArrowRight className="size-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/sign-in"
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                  data-testid="landing-sign-in-btn"
                >
                  Sign in
                </Link>
                <Link
                  to="/sign-up"
                  className={buttonVariants({ size: "sm" })}
                  data-testid="landing-join-btn"
                >
                  Join the community
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden">
        <img src={HERO} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-950/90 via-slate-900/80 to-slate-900/70" />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-12 lg:py-28">
          <div className="animate-fade-up lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
              For community councils, associations and clubs
            </p>
            <h1 className="mt-4 font-heading text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-[56px] lg:leading-[1.05]">
              Every decision, from proposal to done.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">
              Quorum is the meeting and decision tracker for communities: schedule the assembly,
              build the agenda, record who showed up, capture the vote — then track every action to
              completion.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={isSignedIn ? "/dashboard" : "/sign-up"}
                className={buttonVariants({ size: "lg" })}
                data-testid="hero-primary-cta"
              >
                {isSignedIn ? "Go to dashboard" : "Create your account"} <ArrowRight className="size-4" />
              </Link>
              {!isSignedIn && (
                <Link
                  to="/sign-in"
                  className={buttonVariants({
                    variant: "outline",
                    size: "lg",
                    className: "border-white/30 bg-white/10 text-white hover:bg-white/20",
                  })}
                  data-testid="hero-sign-in-cta"
                >
                  Sign in
                </Link>
              )}
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 text-white">
              {[
                ["Agenda-first", "structured meetings"],
                ["Vote records", "kept transparent"],
                ["Deadlines", "tracked to done"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="font-heading text-lg font-semibold">{k}</dt>
                  <dd className="text-sm text-white/70">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="lg:col-span-5">
            <div
              className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-xl"
              data-testid="decision-journey-card"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                How a decision travels
              </p>
              <ol className="mt-5 space-y-4">
                {STEPS.map((s, i) => (
                  <li key={s.label} className="flex items-start gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/15 font-mono text-xs font-semibold">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-white">{s.label}</p>
                      <p className="text-sm text-white/70">{s.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <h2 className="font-heading text-3xl font-semibold tracking-tight">
          The whole meeting lifecycle, in one place
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          From the first calendar invite to the archived minutes — nothing falls through the
          cracks between meetings.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-800 dark:bg-slate-900"
              data-testid="feature-card"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 font-heading text-lg font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground">
              <Gavel className="size-3.5" />
            </span>
            <span className="font-heading font-semibold text-foreground">Quorum</span>
            <span>— community decision tracker</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/sign-in" className="hover:text-foreground" data-testid="footer-sign-in-link">
              Member sign in
            </Link>
            <Link to="/sign-up" className="hover:text-foreground" data-testid="footer-join-link">
              Become a member
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
