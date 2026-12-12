import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, LocateFixed, MapPin, Phone, RefreshCw, Siren } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { IncidentCard } from "@/components/incidents/IncidentCard";
import { useLiveIncidents } from "@/hooks/use-live-incidents";
import { CITY_CONTACTS, nearestCity } from "@/lib/emergency-contacts";
import { CATEGORY_LIST, CATEGORY_META, type IncidentCategory } from "@/lib/safety";
import { guideFor } from "@/lib/crisis-guides";
import { latestIncident } from "@/lib/crisis";

export const Route = createFileRoute("/_authenticated/crisis")({
  head: () => ({ meta: [
    { title: "Crisis Response — SafeRoute Nigeria" },
    { name: "description", content: "Latest Nigerian incident reports, emergency contacts for your nearest listed city, and step-by-step crisis response guidance." },
    { property: "og:title", content: "Crisis Response — SafeRoute Nigeria" },
    { property: "og:description", content: "Find emergency help and practical crisis response steps alongside the latest community reports." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: CrisisPage,
});

function CrisisPage() {
  const { data: incidents = [], isPending, isError, isFetching, dataUpdatedAt, refetch } = useLiveIncidents();
  const latest = latestIncident(incidents);
  const [cityName, setCityName] = useState("");
  const [locationMessage, setLocationMessage] = useState("Choose a city or use your location.");
  const [locating, setLocating] = useState(false);
  const [category, setCategory] = useState<IncidentCategory | "general">("general");
  const [completed, setCompleted] = useState<number[]>([]);
  const [online, setOnline] = useState(true);
  const city = CITY_CONTACTS.find((item) => item.city === cityName);
  const steps = guideFor(category === "general" ? null : category);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  function locate() {
    if (!navigator.geolocation) {
      setLocationMessage("Location is unavailable. Choose your city below.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition((position) => {
      const closest = nearestCity(position.coords.latitude, position.coords.longitude);
      setCityName(closest.city);
      setLocationMessage("Nearest listed city to your location; individual contact distances are not available.");
      setLocating(false);
    }, () => {
      setLocationMessage("Could not get your location. Choose your city below.");
      setLocating(false);
    }, { timeout: 10000, maximumAge: 60000 });
  }

  function changeCategory(value: string) {
    if (value === "general" || CATEGORY_LIST.includes(value as IncidentCategory)) {
      setCategory(value as IncidentCategory | "general");
      setCompleted([]);
    }
  }

  return (
    <AppLayout title="Crisis Response">
      <div className="mx-auto max-w-5xl space-y-8">
        <section className="flex flex-wrap items-center justify-between gap-4 border-y border-danger/30 bg-danger/10 px-4 py-5">
          <div className="flex items-start gap-3">
            <Siren className="mt-1 h-6 w-6 shrink-0 text-danger" />
            <div><h2 className="font-display text-xl font-bold">In immediate danger?</h2><p className="mt-1 text-sm text-muted-foreground">Get to safety and call emergency services first.</p></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild className="bg-danger text-danger-foreground hover:bg-danger/90"><a href="tel:112"><Phone className="h-4 w-4" /> Call 112</a></Button>
            <Button asChild variant="outline"><Link to="/sos"><Siren className="h-4 w-4" /> Emergency SOS</Link></Button>
          </div>
        </section>

        <div className="grid items-start gap-8 lg:grid-cols-2">
          <section className="min-w-0 space-y-4" aria-labelledby="latest-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="latest-heading" className="text-lg font-semibold">Latest incident report</h2>
              <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}><RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin motion-reduce:animate-none" : ""}`} /> Refresh</Button>
            </div>
            <p className="text-xs text-muted-foreground" role="status">
              {!online ? "Offline — reports may be out of date." : isError ? "Live updates unavailable. Emergency contacts and guidance remain available." : dataUpdatedAt ? `Last checked ${new Date(dataUpdatedAt).toLocaleTimeString()}` : "Connecting to incident reports…"}
            </p>
            {latest ? <>
              <IncidentCard incident={latest} />
              <p className="text-xs text-muted-foreground">Reported {new Date(latest.created_at).toLocaleString()}. This is the latest available report across Nigeria, not necessarily nearby or an ongoing emergency.</p>
              <Button variant="outline" onClick={() => changeCategory(latest.category)}>Show {CATEGORY_META[latest.category].label.toLowerCase()} response steps</Button>
            </> : <p className="border-y border-border py-8 text-sm text-muted-foreground">{isPending ? "Loading the latest report…" : isError ? "Unable to load reports. Try Refresh when your connection is restored." : "No incident reports are available yet."}</p>}
            <Button asChild variant="link" className="px-0"><Link to="/map"><MapPin className="h-4 w-4" /> View safety map</Link></Button>
          </section>

          <section className="min-w-0 space-y-4" aria-labelledby="contacts-heading">
            <h2 id="contacts-heading" className="text-lg font-semibold">Emergency contacts near you</h2>
            <div className="flex flex-wrap gap-2">
              <Select value={cityName} onValueChange={(value) => { setCityName(value); setLocationMessage("Showing contacts for your selected city."); }}>
                <SelectTrigger className="min-w-40 flex-1" aria-label="Emergency contact city"><SelectValue placeholder="Choose your city" /></SelectTrigger>
                <SelectContent>{CITY_CONTACTS.map((item) => <SelectItem key={item.city} value={item.city}>{item.city}</SelectItem>)}</SelectContent>
              </Select>
              <Button variant="outline" disabled={locating} onClick={locate}><LocateFixed className="h-4 w-4" />{locating ? "Locating…" : "Use my location"}</Button>
            </div>
            <p className="text-xs text-muted-foreground" role="status">{locationMessage}</p>
            {city && <div className="divide-y divide-border border-y border-border">
              {city.contacts.filter((contact) => ["police", "hospital", "emergency", "fire"].includes(contact.type)).map((contact) => <div key={contact.name} className="py-3">
                <p className="text-sm font-medium">{contact.name}</p>
                {contact.note && <p className="mt-1 text-xs text-muted-foreground">{contact.note}</p>}
                <div className="mt-2 flex flex-wrap gap-2">{contact.phones.map((phone) => <Button key={phone} asChild variant="outline" size="sm"><a href={`tel:${phone.replace(/\s/g, "")}`}><Phone className="h-3.5 w-3.5" />{phone}</a></Button>)}</div>
              </div>)}
            </div>}
            <p className="text-xs text-muted-foreground">Listed numbers can change. If a line does not connect, try 112. This page does not dispatch responders.</p>
            <Button asChild variant="link" className="px-0"><Link to="/emergency">All emergency numbers</Link></Button>
          </section>
        </div>

        <section className="space-y-4 border-t border-border pt-6" aria-labelledby="steps-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 id="steps-heading" className="text-lg font-semibold">Your next steps</h2><p className="mt-1 text-sm text-muted-foreground">General safety guidance — follow emergency responders’ instructions.</p></div>
            <Select value={category} onValueChange={changeCategory}>
              <SelectTrigger className="w-full sm:w-56" aria-label="Crisis type"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="general">General emergency</SelectItem>{CATEGORY_LIST.map((item) => <SelectItem key={item} value={item}>{CATEGORY_META[item].label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <p className="text-xs font-medium text-muted-foreground" aria-live="polite">{completed.length} of {steps.length} steps checked</p>
          <ol className="divide-y divide-border border-y border-border">{steps.map((step, index) => <li key={`${category}-${index}`} className="flex gap-3 py-5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{completed.includes(index) ? <Check className="h-4 w-4" /> : index + 1}</span>
            <label htmlFor={`crisis-step-${index}`} className="min-w-0 flex-1 cursor-pointer"><span className="font-semibold">{step.title}</span><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.detail}</p></label>
            <Checkbox id={`crisis-step-${index}`} className="mt-1" checked={completed.includes(index)} onCheckedChange={(checked) => setCompleted((previous) => checked ? [...previous.filter((value) => value !== index), index] : previous.filter((value) => value !== index))} />
          </li>)}</ol>
          <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setCompleted([])}>Reset checklist</Button><Button asChild variant="outline"><Link to="/circle">Contact family & friends</Link></Button><Button asChild><Link to="/report">Report when safe</Link></Button></div>
        </section>
      </div>
    </AppLayout>
  );
}