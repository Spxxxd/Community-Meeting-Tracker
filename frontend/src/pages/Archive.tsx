import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Archive as ArchiveIcon, MapPin, Search } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { Meeting } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fmtDateTime } from "@/lib/format";

export default function Archive() {
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["meetings", "archived"],
    queryFn: () => apiGet<Meeting[]>("/meetings?scope=archived"),
  });

  const filtered = (q.data ?? []).filter(
    (m) =>
      m.title.toLowerCase().includes(search.toLowerCase()) ||
      m.location.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight" data-testid="archive-title">
            Archive
          </h1>
          <p className="text-muted-foreground">
            Closed meetings with their recorded resolutions — kept for the record.
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search archived meetings…"
            className="w-64 pl-9"
            data-testid="archive-search-input"
          />
        </div>
      </div>

      {q.isPending && <div className="h-40 animate-pulse rounded-xl bg-muted" />}
      {q.isError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200" data-testid="archive-error">
          Could not load the archive just now.
        </p>
      )}

      {q.data && (
        <div className="space-y-3" data-testid="archive-list">
          {filtered.map((m) => (
            <Card key={m.id} className="transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0">
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/meetings/${m.id}`}
                      className="font-heading text-lg font-semibold hover:underline"
                      data-testid={`archive-meeting-link-${m.id}`}
                    >
                      {m.title}
                    </Link>
                    <StatusBadge value={m.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{fmtDateTime(m.scheduled_at)}</p>
                  <p className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="size-3.5" /> {m.location || "Location TBA"}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {m.agenda.length} agenda item{m.agenda.length === 1 ? "" : "s"} ·{" "}
                  {m.rsvp_total} attended/responded
                </p>
              </CardContent>
            </Card>
          ))}
          {filtered.length === 0 && !q.isError && (
            <div className="py-16 text-center" data-testid="archive-empty">
              <ArchiveIcon className="mx-auto size-8 text-muted-foreground/50" />
              <p className="mt-2 text-sm text-muted-foreground">
                {search ? "Nothing in the archive matches that search." : "No archived meetings yet — archive one from the meetings page."}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
