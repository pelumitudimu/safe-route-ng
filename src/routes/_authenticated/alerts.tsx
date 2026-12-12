import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppLayout } from "@/components/layout/AppLayout";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { IncidentCard } from "@/components/incidents/IncidentCard";
import { LiveIndicator } from "@/components/LiveIndicator";
import { NewsRefreshButton } from "@/components/NewsRefreshButton";
import { ReaderModeToggle } from "@/components/ReaderModeToggle";
import { IncidentReader } from "@/components/incidents/IncidentReader";
import { useReaderMode } from "@/hooks/use-reader-mode";
import { useLiveIncidents } from "@/hooks/use-live-incidents";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { timeAgo, type Incident } from "@/lib/safety";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/alerts")({
  component: AlertsPage,
});

function AlertsPage() {
  const { user } = useAuth();
  const { reader, toggle: toggleReader } = useReaderMode();
  const [votes, setVotes] = useState<Record<string, "confirm" | "dispute">>({});
  const [notifs, setNotifs] = useState<{ id: string; title: string; body: string | null; created_at: string }[]>([]);

  const { data: incidents = [], refetch } = useLiveIncidents(200);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("incident_verifications")
      .select("incident_id, vote")
      .eq("user_id", user.id)
      .then(({ data }) => {
        const m: Record<string, "confirm" | "dispute"> = {};
        (data ?? []).forEach((v) => (m[v.incident_id] = v.vote as "confirm" | "dispute"));
        setVotes(m);
      });
    supabase
      .from("notifications")
      .select("id, title, body, created_at")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => setNotifs(data ?? []));
  }, [user?.id]);

  const vote = async (incident: Incident, v: "confirm" | "dispute") => {
    if (!user) return;
    const current = votes[incident.id];
    if (current === v) {
      await supabase.from("incident_verifications").delete().eq("incident_id", incident.id).eq("user_id", user.id);
      setVotes((p) => { const n = { ...p }; delete n[incident.id]; return n; });
    } else {
      await supabase
        .from("incident_verifications")
        .upsert({ incident_id: incident.id, user_id: user.id, vote: v }, { onConflict: "incident_id,user_id" });
      setVotes((p) => ({ ...p, [incident.id]: v }));
    }
    toast.success("Thanks — your input helps verify reports.");
    refetch();
  };

  const danger = incidents.filter((i) => (i.severity === "high" || i.severity === "critical") && i.status !== "resolved");
  const pending = incidents.filter((i) => i.status === "pending");

  return (
    <AppLayout
      title="Alerts & Verification"
      action={
        <>
          <Button asChild size="sm" variant="outline"><Link to="/crisis">Crisis help</Link></Button>
          <Link to="/emergency">
            <Button size="sm" variant="outline" className="gap-1.5">
              <PhoneCall className="h-4 w-4" />
              <span className="hidden sm:inline">Emergency numbers</span>
            </Button>
          </Link>
          <NewsRefreshButton />
          <ReaderModeToggle reader={reader} onToggle={toggleReader} />
          <LiveIndicator className="hidden sm:inline-flex" />
        </>
      }
    >
      <Tabs defaultValue="danger" className="mx-auto max-w-2xl">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="danger">Danger</TabsTrigger>
          <TabsTrigger value="verify">Verify</TabsTrigger>
          <TabsTrigger value="you">For you</TabsTrigger>
        </TabsList>

        <TabsContent value="danger" className="mt-4 grid gap-3">
          {reader ? (
            <IncidentReader incidents={danger} />
          ) : (
            <>
              {danger.map((i) => <IncidentCard key={i.id} incident={i} userVote={votes[i.id] ?? null} onVote={(v) => vote(i, v)} />)}
              {danger.length === 0 && <Empty text="No high-risk alerts right now." />}
            </>
          )}
        </TabsContent>

        <TabsContent value="verify" className="mt-4 grid gap-3">
          {reader ? (
            <IncidentReader incidents={pending} />
          ) : (
            <>
              {pending.map((i) => (
                <IncidentCard key={i.id} incident={i} userVote={votes[i.id] ?? null} onVote={(v) => vote(i, v)} />
              ))}
              {pending.length === 0 && <Empty text="Nothing to verify — all caught up!" />}
            </>
          )}
        </TabsContent>

        <TabsContent value="you" className="mt-4 grid gap-3">
          {notifs.map((n) => (
            <div key={n.id} className="rounded-xl border border-border bg-card p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{n.title}</p>
                <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(n.created_at)}</span>
              </div>
              {n.body && <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>}
            </div>
          ))}
          {notifs.length === 0 && <Empty text="No personal notifications yet." />}
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">{text}</p>;
}
