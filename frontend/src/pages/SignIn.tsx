import { SignIn } from "@clerk/react";
import { Link } from "react-router-dom";
import { Gavel } from "lucide-react";

const HERO =
  "https://images.unsplash.com/photo-1515187029135-18ee286d815b?crop=entropy&cs=srgb&fm=jpg&q=85";

export default function SignInPage() {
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
        <Link to="/" className="flex items-center gap-2" data-testid="brand-link-signin">
          <span className="grid size-9 place-items-center rounded-lg bg-white/15 backdrop-blur">
            <Gavel className="size-4" />
          </span>
          <span className="font-heading text-xl font-bold tracking-tight">Quorum</span>
        </Link>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
            Community decision tracker
          </p>
          <h1 className="mt-3 font-heading text-4xl font-bold leading-tight tracking-tight">
            Every decision, from proposal to done.
          </h1>
          <p className="mt-4 max-w-md text-white/80">
            Schedule assemblies, record who attended, track the votes and carry every decision
            through to completion.
          </p>
          <div
            className="mt-8 max-w-md rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur"
            data-testid="demo-accounts-panel"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/70">
              Demo accounts (preview)
            </p>
            <ul className="mt-2 space-y-1 text-sm text-white/90">
              <li>
                Admin — <span className="font-mono">admin@community.org</span> /{" "}
                <span className="font-mono">Quorum-Admin-2026</span>
              </li>
              <li>
                Member — <span className="font-mono">member@community.org</span> /{" "}
                <span className="font-mono">Quorum-Member-2026</span>
              </li>
            </ul>
          </div>
        </div>
        <p className="text-xs text-white/60">Quorum — run your community in the open.</p>
      </aside>
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[400px]" data-testid="sign-in-card">
          <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp />
        </div>
      </main>
    </div>
  );
}
