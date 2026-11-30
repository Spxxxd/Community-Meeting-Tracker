import { SignUp } from "@clerk/react";
import { Link } from "react-router-dom";
import { Gavel, ListChecks, Vote, CalendarDays } from "lucide-react";

const HERO =
  "https://images.unsplash.com/photo-1529209076408-5a115ec9f1c6?crop=entropy&cs=srgb&fm=jpg&q=85";

const PERKS = [
  { icon: CalendarDays, text: "See the meeting calendar and RSVP in one tap" },
  { icon: Vote, text: "Follow every decision and how the vote landed" },
  { icon: ListChecks, text: "Track the actions assigned to you, with deadlines" },
];

export default function SignUpPage() {
  return (
    <div className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <aside
        className="relative hidden flex-col justify-between p-10 text-white lg:flex"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(15,23,42,0.9) 0%, rgba(30,41,59,0.8) 100%), url(${HERO})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <Link to="/" className="flex items-center gap-2" data-testid="brand-link-signup">
          <span className="grid size-9 place-items-center rounded-lg bg-white/15 backdrop-blur">
            <Gavel className="size-4" />
          </span>
          <span className="font-heading text-xl font-bold tracking-tight">Quorum</span>
        </Link>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
            Join your community
          </p>
          <h1 className="mt-3 font-heading text-4xl font-bold leading-tight tracking-tight">
            Your community, running in the open.
          </h1>
          <ul className="mt-6 space-y-3">
            {PERKS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-white/85">
                <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-white/15">
                  <Icon className="size-3.5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/60">New members start with the member role.</p>
      </aside>
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[400px]" data-testid="sign-up-card">
          <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
        </div>
      </main>
    </div>
  );
}
