import { weekMinutes, formatHours } from "@/lib/roster";
import { monthlyWorkedMinutes } from "@/lib/work-hours";
import { useCallback, useEffect, useMemo, useState } from "react";
import { addDays, addMonths, addWeeks, endOfMonth, format, startOfMonth, startOfWeek } from "date-fns";
import { nl } from "date-fns/locale";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { LogOut, Trash2, Send, Plus, KeyRound, ChevronLeft, ChevronRight, Download, Pencil, Check, X } from "lucide-react";
import InternalAgenda from "@/components/InternalAgenda";
import Quotes from "@/components/Quotes";
import PlannerAgendaNotice from "@/components/PlannerAgendaNotice";
import type { PlannerAgendaItem } from "@/lib/planner-agenda";
import { availabilityDates, recurringDates, shiftWeeks } from "@/lib/availability";
import { groupEventSignups, signupTotals, type EventSignup } from "@/lib/event-signups";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Profile = { id: string; display_name: string; email: string };
type Avail = { id: string; user_id: string; date: string; start_time: string; end_time: string; note: string | null };
type Shift = { id: string; user_id: string; date: string; start_time: string; end_time: string; note: string | null; published: boolean };

const days = () => availabilityDates();
const nice = (d: string) => format(new Date(d + "T12:00"), "EEEE d MMMM", { locale: nl });
const t5 = (t: string) => t.slice(0, 5);

async function staffFn(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("manage-staff", { body });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context: Response }).context.json()).error ?? msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return data;
}

/* ---------------- Login ---------------- */
function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => { staffFn({ action: "needs_bootstrap" }).then((d) => setNeedsSetup(!!d?.needs)).catch(() => {}); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (needsSetup) {
        await staffFn({ action: "bootstrap", password });
        toast.success("Beheeraccount aangemaakt");
        setNeedsSetup(false);
        await supabase.auth.signInWithPassword({ email: "info@paviljoenzuidlanden.nl", password });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error("E-mailadres of wachtwoord onjuist");
      }
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm bg-card border border-border rounded-2xl p-8 shadow-sm space-y-5">
        <div>
          <h1 className="font-display text-3xl uppercase tracking-wider text-primary">Personeel</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {needsSetup ? "Eerste keer: kies een wachtwoord voor info@paviljoenzuidlanden.nl" : "Log in met je account"}
          </p>
        </div>
        {!needsSetup && (
          <div className="space-y-2">
            <Label htmlFor="email">E-mailadres</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="pw">Wachtwoord</Label>
          <Input id="pw" type="password" minLength={needsSetup ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <Button type="submit" className="w-full" disabled={busy}>{needsSetup ? "Beheeraccount aanmaken" : "Inloggen"}</Button>
        {!needsSetup && (
          <button
            type="button"
            className="text-xs text-primary hover:underline w-full text-center"
            onClick={async () => {
              const em = email.trim();
              if (!/^\S+@\S+\.\S+$/.test(em)) { toast.error("Vul eerst je e-mailadres in"); return; }
              try {
                await staffFn({ action: "request_reset", email: em, origin: window.location.origin });
                toast.success("Check je e-mail voor een link om een nieuw wachtwoord in te stellen");
              } catch { toast.error("Er ging iets mis — probeer het later opnieuw"); }
            }}
          >
            Wachtwoord vergeten?
          </button>
        )}
      </form>
    </div>
  );
}

/* ---------------- Beschikbaarheid ---------------- */
function Availability({ user }: { user: User }) {
  const [rows, setRows] = useState<Record<string, Avail>>({});
  const [draft, setDraft] = useState<Record<string, { start: string; end: string; note: string }>>({});
  const [week, setWeek] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [view, setView] = useState<"week" | "month">("month");

  const load = useCallback(async () => {
    const { data } = await supabase.from("availability").select("*").eq("user_id", user.id).gte("date", days()[0]);
    const map: Record<string, Avail> = {};
    (data ?? []).forEach((a) => (map[a.date] = a as Avail));
    setRows(map);
  }, [user.id]);
  useEffect(() => { load(); }, [load]);

  const get = (d: string) => draft[d] ?? (rows[d] ? { start: t5(rows[d].start_time), end: t5(rows[d].end_time), note: rows[d].note ?? "" } : { start: "16:00", end: "22:00", note: "" });

  const save = async (d: string) => {
    const v = get(d);
    const { error } = await supabase.from("availability").upsert(
      { user_id: user.id, date: d, start_time: v.start, end_time: v.end, note: v.note.slice(0, 200) || null },
      { onConflict: "user_id,date" },
    );
    if (error) return toast.error(error.message);
    setDraft((p) => { const n = { ...p }; delete n[d]; return n; });
    toast.success("Opgeslagen"); load();
  };
  const remove = async (d: string) => {
    await supabase.from("availability").delete().eq("user_id", user.id).eq("date", d);
    load();
  };

  const isOpen = (d: string) => [0, 4, 5, 6].includes(new Date(d + "T12:00").getDay());
  const maxDate = days()[days().length - 1];
  const withinWindow = (d: string) => d >= days()[0] && d <= maxDate;
  const isOn = (d: string) => !!rows[d] || !!draft[d];

  const [popup, setPopup] = useState<{ d: string; start: string; end: string; note: string } | null>(null);
  const openPopup = (d: string) => setPopup({ d, ...get(d) });
  const savePopup = async () => {
    if (!popup) return;
    if (popup.end <= popup.start) return toast.error("Eindtijd moet na de begintijd liggen");
    const { error } = await supabase.from("availability").upsert(
      { user_id: user.id, date: popup.d, start_time: popup.start, end_time: popup.end, note: popup.note.slice(0, 200) || null },
      { onConflict: "user_id,date" },
    );
    if (error) return toast.error(error.message);
    setDraft((p) => { const n = { ...p }; delete n[popup.d]; return n; });
    setWeek(startOfWeek(new Date(popup.d + "T12:00"), { weekStartsOn: 1 }));
    toast.success("Beschikbaarheid opgeslagen");
    setPopup(null); load();
  };
  const removePopup = async () => {
    if (!popup) return;
    await remove(popup.d);
    setWeek(startOfWeek(new Date(popup.d + "T12:00"), { weekStartsOn: 1 }));
    toast.success("Afgemeld voor deze dag");
    setPopup(null);
  };

  const [rec, setRec] = useState<{ day: number; start: string; end: string; note: string } | null>(null);
  const saveRecurring = async () => {
    if (!rec) return;
    if (rec.end <= rec.start) return toast.error("Eindtijd moet na de begintijd liggen");
    const dates = recurringDates(rec.day, days()[0], maxDate);
    if (!dates.length) return toast.error("Geen dagen gevonden in de komende 8 weken");
    const { error } = await supabase.from("availability").upsert(
      dates.map((date) => ({ user_id: user.id, date, start_time: rec.start, end_time: rec.end, note: rec.note.slice(0, 200) || null })),
      { onConflict: "user_id,date" },
    );
    if (error) return toast.error(error.message);
    toast.success(`Beschikbaar doorgegeven voor ${dates.length} dagen`);
    setRec(null); load();
  };
  const copyPrevWeek = async () => {
    const target = format(week, "yyyy-MM-dd");
    const from = shiftWeeks(target, -1);
    const { data, error } = await supabase.from("availability").select("*").eq("user_id", user.id).gte("date", from).lt("date", target);
    if (error) return toast.error(error.message);
    const rowsToCopy = (data ?? []).map((a) => ({ user_id: user.id, date: shiftWeeks(a.date, 1), start_time: a.start_time, end_time: a.end_time, note: a.note }))
      .filter((r) => withinWindow(r.date) && isOpen(r.date));
    if (!rowsToCopy.length) return toast.error("Vorige week heb je niets doorgegeven (of deze week valt buiten de periode)");
    const { error: e2 } = await supabase.from("availability").upsert(rowsToCopy, { onConflict: "user_id,date" });
    if (e2) return toast.error(e2.message);
    toast.success(`${rowsToCopy.length} dag(en) van vorige week overgenomen`); load();
  };

  const monthStart = startOfWeek(month, { weekStartsOn: 1 });
  const monthEnd = addDays(startOfWeek(endOfMonth(month), { weekStartsOn: 1 }), 6);
  const monthDays = Array.from({ length: Math.round((monthEnd.getTime() - monthStart.getTime()) / 86400000) + 1 }, (_, i) => format(addDays(monthStart, i), "yyyy-MM-dd"));
  const weekDays = Array.from({ length: 7 }, (_, i) => format(addDays(week, i), "yyyy-MM-dd"));

  const monthCell = (d: string) => {
    const outside = !d.startsWith(format(month, "yyyy-MM"));
    const open = isOpen(d);
    const allowed = open && withinWindow(d);
    const on = isOn(d);
    const v = get(d);
    const today = d === days()[0];
    return (
      <div key={d} className={`border rounded-md p-1 sm:p-2 min-h-14 sm:min-h-24 min-w-0 flex flex-col gap-1 ${outside ? "bg-muted/40 border-border" : today ? "bg-accent/10 border-accent" : "bg-card border-border"}`}>
        <div className={`capitalize text-[11px] sm:text-xs font-semibold leading-none ${outside ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
          {format(new Date(d + "T12:00"), "d MMM", { locale: nl })}
        </div>
        {!open && <span className="hidden sm:inline text-xs text-muted-foreground/60">Gesloten</span>}
        {open && !allowed && <span className="hidden sm:inline text-xs text-muted-foreground/50">—</span>}
        {allowed && (
          <button
            onClick={() => openPopup(d)}
            className={`mt-auto w-full text-left rounded-md px-1.5 sm:px-2 py-1 sm:py-1.5 text-[11px] sm:text-xs leading-tight transition-colors truncate ${on ? "bg-accent text-accent-foreground font-semibold" : "border border-dashed border-muted-foreground/40 text-muted-foreground hover:border-primary/50"}`}
          >
            {on ? (<>
              <span className="sm:hidden">✓</span>
              <span className="hidden sm:inline">{t5(v.start)}–{t5(v.end)}{v.note ? ` · ${v.note}` : ""}</span>
            </>) : (<>
              <span className="sm:hidden">+</span>
              <span className="hidden sm:inline">+ beschikbaar</span>
            </>)}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <Dialog open={!!popup} onOpenChange={(o) => !o && setPopup(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="capitalize">{popup ? nice(popup.d) : ""}</DialogTitle>
            <DialogDescription>Geef door van hoe laat tot hoe laat je kunt werken.</DialogDescription>
          </DialogHeader>
          {popup && (
            <div className="space-y-3">
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1"><Label htmlFor="av-start">Van</Label><Input id="av-start" type="time" value={popup.start} onChange={(e) => setPopup({ ...popup, start: e.target.value })} /></div>
                <div className="flex-1 space-y-1"><Label htmlFor="av-end">Tot</Label><Input id="av-end" type="time" value={popup.end} onChange={(e) => setPopup({ ...popup, end: e.target.value })} /></div>
              </div>
              <div className="space-y-1"><Label htmlFor="av-note">Notitie voor deze dag (optioneel)</Label><Input id="av-note" placeholder="Bijv. kan pas vanaf 18:00, graag bar" maxLength={200} value={popup.note} onChange={(e) => setPopup({ ...popup, note: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            {popup && rows[popup.d] && <Button variant="outline" onClick={removePopup}>Niet beschikbaar</Button>}
            <Button onClick={savePopup}>Opslaan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <p className="text-sm text-muted-foreground">Geef aan wanneer je kunt werken op donderdag t/m zondag (tot 8 weken vooruit). Klik in de maandweergave op een dag om je tijden door te geven; dit zie je ook direct terug in de weekweergave.</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1" aria-label="Beschikbaarheidweergave">
          <Button size="sm" variant={view === "month" ? "default" : "outline"} onClick={() => setView("month")}>Maand</Button>
          <Button size="sm" variant={view === "week" ? "default" : "outline"} onClick={() => setView("week")}>Week</Button>
        </div>
        {view === "month" && <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={() => setMonth(addMonths(month, -1))} aria-label="Vorige maand"><ChevronLeft className="w-4 h-4" /></Button>
          <Button size="sm" variant="outline" onClick={() => setMonth(startOfMonth(new Date()))}>Deze maand</Button>
          <Button size="icon" variant="outline" onClick={() => setMonth(addMonths(month, 1))} aria-label="Volgende maand"><ChevronRight className="w-4 h-4" /></Button>
          <span className="font-display uppercase text-primary capitalize w-full sm:w-auto">{format(month, "MMMM yyyy", { locale: nl })}</span>
        </div>}
      </div>
      <Dialog open={!!rec} onOpenChange={(o) => !o && setRec(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Vaste dag doorgeven</DialogTitle>
            <DialogDescription>Bijvoorbeeld "elke vrijdag kan ik". Dit wordt ingevuld voor alle komende 8 weken.</DialogDescription>
          </DialogHeader>
          {rec && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1" aria-label="Dag kiezen">
                {[[4, "Donderdag"], [5, "Vrijdag"], [6, "Zaterdag"], [0, "Zondag"]].map(([n, l]) => (
                  <Button key={n} size="sm" type="button" variant={rec.day === n ? "default" : "outline"} onClick={() => setRec({ ...rec, day: n as number })}>Elke {String(l).toLowerCase()}</Button>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1"><Label htmlFor="rec-start">Van</Label><Input id="rec-start" type="time" step={900} value={rec.start} onChange={(e) => setRec({ ...rec, start: e.target.value })} /></div>
                <div className="flex-1 space-y-1"><Label htmlFor="rec-end">Tot</Label><Input id="rec-end" type="time" step={900} value={rec.end} onChange={(e) => setRec({ ...rec, end: e.target.value })} /></div>
              </div>
              <div className="space-y-1"><Label htmlFor="rec-note">Notitie (optioneel)</Label><Input id="rec-note" placeholder="Bijv. kan pas vanaf 18:00, graag bar" maxLength={200} value={rec.note} onChange={(e) => setRec({ ...rec, note: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter><Button onClick={saveRecurring}>Doorgeven voor 8 weken</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setRec({ day: 5, start: "16:00", end: "22:00", note: "" })}>Vaste dag doorgeven</Button>
        {view === "week" && <Button size="sm" variant="outline" onClick={copyPrevWeek}>Vorige week kopiëren</Button>}
      </div>
      {view === "week" && <WeekNav week={week} setWeek={setWeek} />}
      {view === "month" && (
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1" aria-label="Maandbeschikbaarheid">
          {["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"].map((d) => <div key={d} className="text-center text-[10px] sm:text-xs font-semibold uppercase text-muted-foreground py-1 sm:py-2">{d}</div>)}
          {monthDays.map((d) => monthCell(d))}
        </div>
      )}
      {view === "week" && (
        <div className="space-y-2">
          {weekDays.filter((d) => isOpen(d)).map((d) => {
            const allowed = withinWindow(d);
            const on = isOn(d);
            const v = get(d);
            return (
              <div key={d} className={`rounded-xl border p-3 flex flex-wrap items-center gap-3 ${on ? "border-accent bg-accent/10" : "border-border bg-card"} ${!allowed ? "opacity-50" : ""}`}>
                <Switch disabled={!allowed} checked={on} onCheckedChange={(c) => (c ? setDraft((p) => ({ ...p, [d]: v })) : rows[d] ? remove(d) : setDraft((p) => { const n = { ...p }; delete n[d]; return n; }))} />
                <span className="w-44 capitalize font-medium text-sm">{nice(d)}</span>
                {on && allowed && (
                  <>
                    <Input type="time" className="w-28" value={v.start} onChange={(e) => setDraft((p) => ({ ...p, [d]: { ...v, start: e.target.value } }))} />
                    <span className="text-muted-foreground">–</span>
                    <Input type="time" className="w-28" value={v.end} onChange={(e) => setDraft((p) => ({ ...p, [d]: { ...v, end: e.target.value } }))} />
                    <Input placeholder="Notitie, bijv. graag bar" className="flex-1 min-w-[140px]" maxLength={200} value={v.note} onChange={(e) => setDraft((p) => ({ ...p, [d]: { ...v, note: e.target.value } }))} />
                    {draft[d] && <Button size="sm" onClick={() => save(d)}>Opslaan</Button>}
                  </>
                )}
                {on && !allowed && <span className="text-xs text-muted-foreground italic">Buiten de aanmeldperiode</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- Weeknavigatie ---------------- */
function WeekNav({ week, setWeek, children }: { week: Date; setWeek: (d: Date) => void; children?: React.ReactNode }) {
  const end = addDays(week, 6);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button size="icon" variant="outline" onClick={() => setWeek(addWeeks(week, -1))} aria-label="Vorige week"><ChevronLeft className="w-4 h-4" /></Button>
        <Button size="sm" variant="outline" onClick={() => setWeek(startOfWeek(new Date(), { weekStartsOn: 1 }))}>Deze week</Button>
        <Button size="icon" variant="outline" onClick={() => setWeek(addWeeks(week, 1))} aria-label="Volgende week"><ChevronRight className="w-4 h-4" /></Button>
        <span className="font-display uppercase tracking-wider text-primary sm:ml-2 capitalize w-full sm:w-auto">
          {format(week, "d MMM", { locale: nl })} – {format(end, "d MMM yyyy", { locale: nl })}
        </span>
      </div>
      {children}
    </div>
  );
}

/* ---------------- Rooster bekijken (agenda) ---------------- */
function MySchedule({ user, profiles }: { user: User; profiles: Profile[] }) {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [week, setWeek] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [view, setView] = useState<"week" | "month">("month");
  const [loading, setLoading] = useState(false);
  const monthStart = startOfWeek(month, { weekStartsOn: 1 });
  const monthEnd = addDays(startOfWeek(endOfMonth(month), { weekStartsOn: 1 }), 6);
  const monthDays = Array.from({ length: Math.round((monthEnd.getTime() - monthStart.getTime()) / 86400000) + 1 }, (_, i) => format(addDays(monthStart, i), "yyyy-MM-dd"));
  const weekDays = Array.from({ length: 7 }, (_, i) => format(addDays(week, i), "yyyy-MM-dd"));
  const visibleDays = view === "month" ? monthDays : weekDays;
  useEffect(() => {
    let active = true;
    setLoading(true);
    supabase.from("shifts").select("*").eq("published", true)
      .gte("date", visibleDays[0]).lte("date", visibleDays[visibleDays.length - 1])
      .order("date").order("start_time")
      .then(({ data, error }) => {
        if (!active) return;
        if (error) toast.error("Rooster kon niet worden geladen");
        setShifts((data ?? []) as Shift[]);
        setLoading(false);
      });
    return () => { active = false; };
  }, [view, week, month]);
  const name = (id: string) => profiles.find((p) => p.id === id)?.display_name ?? "—";
  const dayCell = (d: string, compact: boolean) => {
    const list = shifts.filter((s) => s.date === d);
    const past = d < days()[0];
    const own = list.filter((s) => s.user_id === user.id);
    const colleagues = list.filter((s) => s.user_id !== user.id);
    const today = d === days()[0];
    const outside = compact && !d.startsWith(format(month, "yyyy-MM"));
    return (
      <div key={d} className={`border border-border rounded-md p-1 sm:p-2 min-w-0 flex flex-col gap-1 ${compact ? "min-h-16 sm:min-h-28" : "min-h-[120px]"} ${today ? "bg-accent/10 border-accent" : outside ? "bg-muted/40" : "bg-card"}`}>
        <div className={`capitalize text-[11px] sm:text-xs font-semibold leading-none ${outside ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
          {format(new Date(d + "T12:00"), compact ? "d MMM" : "EEE d MMM", { locale: nl })}
        </div>
        {!list.length && <span className="hidden sm:inline text-xs text-muted-foreground/60">—</span>}
        {own.map((s) => (
          <div key={s.id} className={`rounded-md px-0.5 sm:px-2 py-1 sm:py-1.5 text-[10px] sm:text-xs font-semibold break-words ${past ? "bg-muted text-muted-foreground border border-border" : "bg-accent text-accent-foreground"}`}>
            <div className="sm:hidden leading-tight">Jij<span className="block whitespace-nowrap tabular-nums text-[9px]">{t5(s.start_time)}</span><span className="block whitespace-nowrap tabular-nums text-[9px]">{t5(s.end_time)}</span></div>
            <div className="hidden sm:block">Jij · {t5(s.start_time)}–{t5(s.end_time)}</div>
            {s.note && <div className="hidden sm:block font-normal break-words">{s.note}</div>}
          </div>
        ))}
        {colleagues.length > 0 && (
          <div className={`border-t border-border pt-1 mt-auto ${past ? "opacity-50" : ""}`}>
          <div className="sm:hidden space-y-0.5">
            {colleagues.map((s) => (
              <div key={s.id} className="text-[9px] leading-tight" title={`${name(s.user_id)} · ${t5(s.start_time)}–${t5(s.end_time)}`}>
                <div className="text-foreground truncate">{name(s.user_id).split(" ")[0]}</div>
                <div className="text-muted-foreground/70 tabular-nums"><span className="block whitespace-nowrap">{t5(s.start_time)}</span><span className="block whitespace-nowrap">{t5(s.end_time)}</span></div>
              </div>
            ))}
          </div>
            {colleagues.map((s) => (
              <div key={s.id} className="hidden sm:block text-xs py-1 break-words">
                <div className="font-medium text-foreground">{name(s.user_id)}</div>
                <div className="text-muted-foreground">{t5(s.start_time)}–{t5(s.end_time)}{s.note && ` · ${s.note}`}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1" aria-label="Roosterweergave">
          <Button size="sm" variant={view === "month" ? "default" : "outline"} onClick={() => setView("month")}>Maand</Button>
          <Button size="sm" variant={view === "week" ? "default" : "outline"} onClick={() => setView("week")}>Week</Button>
        </div>
        {view === "month" && <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={() => setMonth(addMonths(month, -1))} aria-label="Vorige maand"><ChevronLeft className="w-4 h-4" /></Button>
          <Button size="sm" variant="outline" onClick={() => setMonth(startOfMonth(new Date()))}>Deze maand</Button>
          <Button size="icon" variant="outline" onClick={() => setMonth(addMonths(month, 1))} aria-label="Volgende maand"><ChevronRight className="w-4 h-4" /></Button>
          <span className="font-display uppercase text-primary capitalize w-full sm:w-auto">{format(month, "MMMM yyyy", { locale: nl })}</span>
        </div>}
      </div>
      {view === "week" && <WeekNav week={week} setWeek={setWeek} />}
      {loading && <p className="text-sm text-muted-foreground">Rooster laden…</p>}
      {!loading && !shifts.length && <p className="text-sm text-muted-foreground">Voor deze periode is nog geen rooster gepubliceerd.</p>}
      {view === "month" ? (
        <div className="grid grid-cols-7 gap-0.5 sm:gap-1" aria-label="Maandrooster">
          {["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"].map((d) => <div key={d} className="text-center text-[10px] sm:text-xs font-semibold uppercase text-muted-foreground py-1 sm:py-2">{d}</div>)}
          {monthDays.map((d) => dayCell(d, true))}
        </div>
      ) : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">{weekDays.map((d) => dayCell(d, false))}</div>}
    </div>
  );
}

/* ---------------- Herinnering beschikbaarheid ---------------- */
const next14Open = () => Array.from({ length: 14 }, (_, i) => addDays(new Date(), i)).filter((d) => [0, 4, 5, 6].includes(d.getDay())).map((d) => format(d, "yyyy-MM-dd"));

function AvailReminder({ user, onGo }: { user: User; onGo: () => void }) {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const open = next14Open();
    supabase.from("availability").select("date").eq("user_id", user.id).in("date", open)
      .then(({ data }) => setMissing((data ?? []).length === 0));
  }, [user.id]);
  if (!missing) return null;
  return (
    <div className="mb-6 rounded-xl border border-primary/40 bg-primary/10 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
      <div>
        <p className="font-medium text-foreground">Geef je beschikbaarheid door</p>
        <p className="text-sm text-muted-foreground">Je hebt voor de komende 2 weken nog geen beschikbaarheid doorgegeven.</p>
      </div>
      <Button size="sm" onClick={onGo}>Naar mijn beschikbaarheid</Button>
    </div>
  );
}

function MissingAvail({ profiles, me }: { profiles: Profile[]; me: string }) {
  const [filled, setFilled] = useState<Set<string> | null>(null);
  const [admins, setAdmins] = useState<Set<string>>(new Set());
  useEffect(() => {
    Promise.all([
      supabase.from("availability").select("user_id").in("date", next14Open()),
      supabase.from("user_roles").select("user_id, role").eq("role", "admin"),
    ]).then(([a, r]) => {
      setFilled(new Set((a.data ?? []).map((x) => x.user_id)));
      setAdmins(new Set((r.data ?? []).map((x) => x.user_id)));
    });
  }, []);
  if (!filled) return null;
  const list = profiles.filter((p) => p.id !== me && !admins.has(p.id) && !filled.has(p.id));
  return (
    <div className="mb-6 rounded-xl border border-border bg-card p-4">
      <p className="font-medium text-foreground mb-1">Beschikbaarheid komende 2 weken</p>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">Iedereen heeft beschikbaarheid doorgegeven.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-2">Nog niets doorgegeven:</p>
          <div className="flex flex-wrap gap-2">{list.map((p) => <Badge key={p.id} variant="outline">{p.display_name}</Badge>)}</div>
        </>
      )}
    </div>
  );
}

/* ---------------- Rooster maken (beheer, agenda) ---------------- */
function Planner({ profiles, onOpenAgenda }: { profiles: Profile[]; onOpenAgenda?: (id: string) => void }) {
  const [date, setDate] = useState(days()[0]);
  const [week, setWeek] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [avail, setAvail] = useState<Avail[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [form, setForm] = useState({ user_id: "", start: "16:00", end: "22:00", note: "" });
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ start: "", end: "", note: "" });

  const [agenda, setAgenda] = useState<PlannerAgendaItem[]>([]);
  const [agendaError, setAgendaError] = useState(false);
  useEffect(() => {
    let active = true;
    const loadAgenda = async () => {
      const { data, error } = await supabase.from("internal_agenda")
        .select("id,title,event_date,start_time,end_time,guests,status,kind")
        .gte("event_date", format(week, "yyyy-MM-dd"))
        .lte("event_date", format(addDays(week, 6), "yyyy-MM-dd"))
        .order("start_time", { ascending: true, nullsFirst: false });
      if (!active) return;
      setAgenda(data ?? []);
      setAgendaError(!!error);
    };
    loadAgenda();
    return () => { active = false; };
  }, [week]);

  const load = useCallback(async () => {
    const [a, s] = await Promise.all([
      supabase.from("availability").select("*").gte("date", days()[0]),
      supabase.from("shifts").select("*").order("date").order("start_time"),
    ]);
    setAvail((a.data ?? []) as Avail[]); setShifts((s.data ?? []) as Shift[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const name = (id: string) => profiles.find((p) => p.id === id)?.display_name ?? "—";
  const weekDays = Array.from({ length: 7 }, (_, i) => format(addDays(week, i), "yyyy-MM-dd"));
  const dayAvail = avail.filter((a) => a.date === date);
  const drafts = shifts.filter((s) => !s.published);
  const [admins, setAdmins] = useState<Set<string> | null>(null);
  useEffect(() => {
    supabase.from("user_roles").select("user_id").eq("role", "admin")
      .then(({ data }) => setAdmins(new Set((data ?? []).map((x) => x.user_id))));
  }, []);
  const staff = admins ? profiles.filter((p) => !admins.has(p.id)) : [];
  const minutes = weekMinutes(shifts, weekDays);
  const availWeek = new Set(avail.filter((a) => weekDays.includes(a.date)).map((a) => a.user_id));
  const unplanned = staff.filter((p) => !minutes.has(p.id));

  const add = async (v = form) => {
    if (!v.user_id) return toast.error("Kies een medewerker");
    const { error } = await supabase.from("shifts").insert({ user_id: v.user_id, date, start_time: v.start, end_time: v.end, note: v.note || null });
    if (error) return toast.error(error.message);
    load();
  };
  const del = async (id: string) => { await supabase.from("shifts").delete().eq("id", id); load(); };
  const startEdit = (s: Shift) => { setEditId(s.id); setEditForm({ start: t5(s.start_time), end: t5(s.end_time), note: s.note ?? "" }); };
  const saveEdit = async () => {
    if (!editId) return;
    const { error } = await supabase.from("shifts").update({ start_time: editForm.start, end_time: editForm.end, note: editForm.note || null }).eq("id", editId);
    if (error) return toast.error(error.message);
    toast.success("Dienst aangepast"); setEditId(null); load();
  };
  const notifyPublished = async (ids: string[]) => {
    if (!ids.length) return;
    try { await supabase.functions.invoke("notify-schedule-published", { body: { shiftIds: ids } }); } catch { /* stille fout */ }
  };
  const togglePub = async (s: Shift) => {
    const publishing = !s.published;
    await supabase.from("shifts").update({ published: !s.published }).eq("id", s.id);
    if (publishing) notifyPublished([s.id]);
    load();
  };
  const publishAll = async () => {
    const ids = drafts.map((d) => d.id);
    const { error } = await supabase.from("shifts").update({ published: true }).eq("published", false);
    if (error) return toast.error(error.message);
    notifyPublished(ids);
    toast.success("Rooster gepubliceerd"); load();
  };

  return (
    <div className="space-y-4">
      <WeekNav week={week} setWeek={setWeek}>
        <Button onClick={publishAll} disabled={!drafts.length}><Send className="w-4 h-4" /> Publiceer concepten ({drafts.length})</Button>
      </WeekNav>

      {admins && staff.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="font-medium text-foreground mb-2">Deze week ingepland</p>
          <div className="flex flex-wrap gap-2 mb-2">
            {staff.filter((p) => minutes.has(p.id)).sort((a, b) => (minutes.get(b.id)! - minutes.get(a.id)!)).map((p) => (
              <Badge key={p.id} className="bg-primary/10 text-foreground border border-primary/30 hover:bg-primary/10">{p.display_name} · {formatHours(minutes.get(p.id)!)}</Badge>
            ))}
          </div>
          {unplanned.length === 0 ? (
            <p className="text-sm text-muted-foreground">Iedereen staat deze week ingepland.</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-1">Nog niet ingepland:</p>
              <div className="flex flex-wrap gap-2">
                {unplanned.map((p) => (
                  <Badge key={p.id} variant="outline" className={availWeek.has(p.id) ? "border-accent text-accent" : ""}>
                    {p.display_name}{availWeek.has(p.id) ? " · beschikbaar" : ""}
                  </Badge>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {agendaError && <p role="alert" className="text-sm text-destructive">Interne agenda kon niet worden geladen. Open Rooster maken opnieuw om het nogmaals te proberen.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
        {weekDays.map((d) => {
          const list = shifts.filter((s) => s.date === d);
          const nAvail = avail.filter((a) => a.date === d).length;
          const selected = d === date;
          const today = d === days()[0];
          const past = d < days()[0];
          return (
            <button key={d} onClick={() => setDate(d)} className={`rounded-xl border p-3 min-h-[120px] text-left transition-colors ${selected ? "border-primary ring-2 ring-primary/30 bg-card" : past ? "border-border bg-muted/40" : today ? "border-accent bg-accent/5" : "border-border bg-card"}`}>
              <div className="capitalize text-xs font-semibold text-muted-foreground mb-0.5">
                {format(new Date(d + "T12:00"), "EEE d MMM", { locale: nl })}
              </div>
              <div className="text-[11px] text-muted-foreground mb-2">{nAvail} beschikbaar</div>
              <PlannerAgendaNotice items={agenda} date={d} onOpen={onOpenAgenda} />
              {list.map((s) => (
                <div key={s.id} className={`rounded-lg px-2 py-1.5 mb-1.5 text-xs ${past ? "bg-muted text-muted-foreground border border-border" : s.published ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground border border-dashed border-muted-foreground/40"}`}>
                  <div className="font-semibold">{name(s.user_id)}</div>
                  <div className="opacity-80">{t5(s.start_time)}–{t5(s.end_time)}{s.note && ` · ${s.note}`}</div>
                  {!s.published && <div className="opacity-70 italic">concept</div>}
                </div>
              ))}
            </button>
          );
        })}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-display uppercase tracking-wider text-primary mb-3 capitalize">Beschikbaar op {nice(date)}</h3>
          {!dayAvail.length && <p className="text-sm text-muted-foreground">Niemand heeft zich beschikbaar gesteld.</p>}
          {dayAvail.map((a) => {
            const planned = shifts.some((s) => s.date === date && s.user_id === a.user_id);
            return (
            <div key={a.id} className="flex items-center justify-between py-1.5 text-sm border-b border-border last:border-0">
              <span>{name(a.user_id)} <span className="text-muted-foreground">{t5(a.start_time)}–{t5(a.end_time)}{a.note && ` · ${a.note}`}</span></span>
              {planned ? (
                <Badge variant="default">Gepland</Badge>
              ) : (
                <Button size="sm" variant="outline" onClick={() => {
                  setForm({ user_id: a.user_id, start: t5(a.start_time), end: t5(a.end_time), note: "" });
                  document.getElementById("plan-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
                  toast("Pas de tijden aan en klik op Toevoegen");
                }}><Plus className="w-3 h-3" /> Inplannen</Button>
              )}
            </div>
            );
          })}
          <div id="plan-form" className="mt-4 pt-4 border-t border-border space-y-2">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Inplannen</p>
            <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
              <option value="">Kies medewerker…</option>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
            </select>
            <div className="flex gap-2">
              <Input type="time" step={900} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
              <Input type="time" step={900} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
            </div>
            <Input placeholder="Taak / opmerking (bijv. bar, keuken)" maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <Button size="sm" onClick={() => add()}>Toevoegen</Button>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-display uppercase tracking-wider text-primary mb-3 capitalize">Diensten op {nice(date)}</h3>
          {!shifts.filter((s) => s.date === date).length && <p className="text-sm text-muted-foreground">Nog geen diensten.</p>}
          {shifts.filter((s) => s.date === date).map((s) => (
            <div key={s.id} className={`py-1.5 text-sm border-b border-border last:border-0 ${date < days()[0] ? "opacity-60" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span>{name(s.user_id)} <span className="text-muted-foreground">{t5(s.start_time)}–{t5(s.end_time)}{s.note && ` · ${s.note}`}</span></span>
                <span className="flex items-center gap-2">
                  <button onClick={() => togglePub(s)}><Badge variant={s.published ? "default" : "outline"}>{s.published ? "Gepubliceerd" : "Concept"}</Badge></button>
                  <Button size="icon" variant="ghost" onClick={() => (editId === s.id ? setEditId(null) : startEdit(s))} aria-label="Bewerken"><Pencil className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => del(s.id)} aria-label="Verwijderen"><Trash2 className="w-4 h-4" /></Button>
                </span>
              </div>
              {editId === s.id && (
                <div className="mt-2 space-y-2 rounded-lg border border-border bg-background p-3">
                  <div className="flex gap-2">
                    <Input type="time" step={900} value={editForm.start} onChange={(e) => setEditForm({ ...editForm, start: e.target.value })} />
                    <Input type="time" step={900} value={editForm.end} onChange={(e) => setEditForm({ ...editForm, end: e.target.value })} />
                  </div>
                  <Input placeholder="Taak / opmerking (bijv. bar, keuken)" maxLength={200} value={editForm.note} onChange={(e) => setEditForm({ ...editForm, note: e.target.value })} />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={saveEdit}><Check className="w-4 h-4" /> Opslaan</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditId(null)}><X className="w-4 h-4" /> Annuleren</Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Personeelsbeheer ---------------- */
type Signup = EventSignup;
const EVENT_LABELS: Record<string, string> = {
  sent: "Verstuurd", rejected: "Geweigerd", bounced: "Onbestelbaar", complained: "Als spam gemeld",
  unsubscribed: "Afgemeld", suppressed: "Geblokkeerd", rate_limited: "Te veel tegelijk",
};

function MailTest() {
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<{ timestamp: string; event_type: string; status?: string }[] | null>(null);
  const run = async (action: "send" | "status") => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("send-test-email", { body: { action } });
    setBusy(false);
    if (error) { toast.error("Controleren mislukt"); return; }
    if (data?.send) (data.send.ok ? toast.success : toast.error)(data.send.message);
    setEvents(data?.events ?? []);
  };
  return (
    <div className="mb-6 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display uppercase tracking-wider text-sm">Meldingen testen</p>
          <p className="text-sm text-muted-foreground">Stuur een testmail naar info@paviljoenzuidlanden.nl en bekijk de afleverstatus.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => run("send")} disabled={busy}><Send className="w-4 h-4 mr-1" />Testmelding sturen</Button>
          <Button size="sm" variant="outline" onClick={() => run("status")} disabled={busy}>Status controleren</Button>
        </div>
      </div>
      {events && (
        <div className="mt-3 text-sm">
          {events.length === 0 ? (
            <p className="text-muted-foreground">Nog geen mails naar dit adres in de afgelopen 7 dagen.</p>
          ) : (
            <ul className="space-y-1">
              {events.map((e, i) => (
                <li key={i} className="flex flex-wrap gap-2">
                  <span className="text-muted-foreground">{new Date(e.timestamp).toLocaleString("nl-NL")}</span>
                  <Badge variant={e.event_type === "sent" ? "default" : "destructive"}>{EVENT_LABELS[e.event_type] ?? e.event_type}</Badge>
                  {e.status && <span className="text-muted-foreground">{e.status}</span>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted-foreground">"Verstuurd" betekent dat de mail is afgegeven; of hij geopend is, wordt niet bijgehouden.</p>
        </div>
      )}
    </div>
  );
}

function Signups() {
  const [rows, setRows] = useState<Signup[]>([]);
  const [selectedEvent, setSelectedEvent] = useState("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const load = useCallback(async () => {
    const collected: Signup[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("event_signups").select("*").order("created_at", { ascending: true }).order("id").range(offset, offset + 499);
      if (error) { setLoadError(true); setLoading(false); toast.error("Aanmeldingen laden mislukt"); return; }
      collected.push(...(data ?? []));
      if (!data || data.length < 500) break;
    }
    setRows(collected);
    setLoadError(false);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  const setAdmission = async (s: Signup) => {
    setBusyId(s.id);
    const { error } = await supabase.rpc("set_quiz_team_admission", { _signup_id: s.id, _admitted: s.reserve });
    if (error) toast.error("Status wijzigen mislukt");
    else {
      setRows((current) => current.map((row) => row.id === s.id ? { ...row, reserve: !s.reserve } : row));
      toast.success(s.reserve ? `${s.team_name} is toegelaten` : `${s.team_name} staat op de reservelijst`);
    }
    setBusyId(null);
  };
  const remove = async (s: Signup) => {
    if (!window.confirm(`Aanmelding van ${s.name} verwijderen?`)) return;
    const { error } = await supabase.from("event_signups").delete().eq("id", s.id);
    if (error) toast.error(error.message); else load();
  };
  const groups = groupEventSignups(rows);
  const visibleGroups = groups.filter((group) => selectedEvent === "all" || group.key === selectedEvent);
  if (loading) return <p className="text-muted-foreground py-6">Aanmeldingen laden…</p>;
  if (loadError) return <Button variant="outline" onClick={load}>Opnieuw laden</Button>;
  if (!rows.length) return <p className="text-muted-foreground py-6">Nog geen aanmeldingen voor activiteiten.</p>;
  return (
    <div className="space-y-6">
      <div className="max-w-lg space-y-2">
        <Label htmlFor="signup-event">Evenement</Label>
        <Select value={selectedEvent} onValueChange={setSelectedEvent}>
          <SelectTrigger id="signup-event"><SelectValue placeholder="Alle evenementen" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle evenementen</SelectItem>
            {groups.map((group) => <SelectItem key={group.key} value={group.key}>{group.title} — {group.date}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {visibleGroups.map((group) => {
        const totals = signupTotals(group.rows);
        const teams = group.rows.some((s) => s.team_name);
        return (
          <section key={group.key} className="border-t border-border pt-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="font-display text-xl uppercase">{group.title}</h3><p className="text-sm text-muted-foreground">{group.date}</p></div>
              <div className="flex flex-wrap gap-2">
                <Badge>{teams ? `${totals.admitted} teams toegelaten · ${totals.people} personen` : `${group.rows.length} aanmeldingen`}</Badge>
                {teams && <Badge variant="outline">{totals.reserve} op reservelijst</Badge>}
                <Button size="sm" variant="outline" onClick={() => {
                  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
                  const header = teams ? ["Team", "Personen", "Status", "Contactpersoon", "E-mail", "Telefoon", "Aangemeld op"] : ["Naam", "E-mail", "Telefoon", "Aangemeld op"];
                  const lines = group.rows.map((s) => {
                    const when = format(new Date(s.created_at), "dd-MM-yyyy HH:mm");
                    return (teams ? [s.team_name, s.team_size, s.reserve ? "Reservelijst" : "Toegelaten", s.name, s.email, s.phone, when] : [s.name, s.email, s.phone, when]).map(cell).join(";");
                  });
                  const blob = new Blob(["\uFEFF", header.map(cell).join(";"), "\r\n", lines.join("\r\n"), "\r\n"], { type: "text/csv;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `deelnemers-${`${group.title}-${group.date}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.csv`;
                  document.body.appendChild(a); a.click(); a.remove();
                  setTimeout(() => URL.revokeObjectURL(url), 30000);
                }}>CSV downloaden</Button>
              </div>
            </div>
            {(teams ? [false, true] : [false]).map((reserve) => {
              const list = group.rows.filter((s) => s.reserve === reserve);
              return <div key={String(reserve)} className="space-y-2">
                {teams && <h4 className="font-semibold text-sm">{reserve ? "Reservelijst" : "Toegelaten teams"}</h4>}
                {list.length === 0 && <p className="text-sm text-muted-foreground">{reserve ? "Geen teams op de reservelijst." : "Nog geen teams toegelaten."}</p>}
                <div className="divide-y divide-border">
                  {list.map((s) => <div key={s.id} className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 py-3 text-sm" data-signup-id={s.id}>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-semibold break-words">{s.team_name ? `${s.team_name} · ${s.team_size ?? "?"} ${s.team_size === 1 ? "persoon" : "personen"}` : s.name}</p>
                      <Badge variant={s.reserve ? "outline" : "secondary"}>{s.reserve ? "Reservelijst" : s.team_name ? "Toegelaten" : "Ingeschreven"}</Badge>
                      <div className="text-xs text-muted-foreground break-words">{s.team_name ? `Contact: ${s.name} · ` : ""}<a href={`mailto:${s.email}`} className="underline break-all">{s.email}</a>{s.phone ? ` · ${s.phone}` : ""}</div>
                      <p className="text-xs text-muted-foreground">{format(new Date(s.created_at), "d MMM HH:mm", { locale: nl })}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {s.team_name && <Button size="sm" variant={s.reserve ? "default" : "outline"} disabled={busyId !== null} onClick={() => setAdmission(s)}>
                        {s.reserve && <Check className="w-4 h-4 mr-1" />}{busyId === s.id ? "Opslaan…" : s.reserve ? "Toelaten" : "Naar reservelijst"}
                      </Button>}
                      <Button size="icon" variant="ghost" disabled={busyId !== null} onClick={() => remove(s)} aria-label={`Aanmelding ${s.team_name ?? s.name} verwijderen`}><Trash2 className="w-4 h-4" /></Button>
                    </div>
                  </div>)}
                </div>
              </div>;
            })}
          </section>
        );
      })}
    </div>
  );
}

function StaffAdmin({ profiles, reload, me }: { profiles: Profile[]; reload: () => void; me: string }) {
  const [f, setF] = useState({ name: "", email: "", isAdmin: false });
  const [busy, setBusy] = useState(false);
  const [lastSeen, setLastSeen] = useState<Record<string, string | null>>({});

  const loadLastSeen = useCallback(async () => {
    try {
      const d = await staffFn({ action: "list" });
      const map: Record<string, string | null> = {};
      (d?.users ?? []).forEach((u: { id: string; last_sign_in_at: string | null }) => { map[u.id] = u.last_sign_in_at; });
      setLastSeen(map);
    } catch { /* niet kritiek */ }
  }, []);
  useEffect(() => { loadLastSeen(); }, [loadLastSeen]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await staffFn({ action: "create", ...f, origin: window.location.origin });
      toast.success(d?.mailSent ? "Medewerker toegevoegd — welkomstmail verstuurd" : "Medewerker toegevoegd (welkomstmail kon niet worden verstuurd)");
      setF({ name: "", email: "", isAdmin: false }); reload(); loadLastSeen();
    }
    catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  };
  const sendReset = async (p: Profile) => {
    try {
      const d = await staffFn({ action: "send_reset", email: p.email, name: p.display_name, origin: window.location.origin });
      toast.success(d?.mailSent ? `Wachtwoord-link verstuurd naar ${p.email}` : "E-mail kon niet worden verstuurd");
    }
    catch (err) { toast.error((err as Error).message); }
  };
  const remove = async (p: Profile) => {
    if (!window.confirm(`${p.display_name} verwijderen?`)) return;
    try { await staffFn({ action: "delete", userId: p.id }); reload(); } catch (err) { toast.error((err as Error).message); }
  };
  const seen = (id: string) => {
    const v = lastSeen[id];
    if (v === undefined) return null;
    if (!v) return <span className="block text-xs text-amber-600">Nog niet ingelogd</span>;
    return <span className="block text-xs text-muted-foreground">Laatst ingelogd: {format(new Date(v), "d MMM yyyy, HH:mm", { locale: nl })}</span>;
  };
  return (
    <div className="grid md:grid-cols-2 gap-6">
      <form onSubmit={create} className="rounded-xl border border-border bg-card p-4 space-y-3">
        <h3 className="font-display uppercase tracking-wider text-primary">Medewerker toevoegen</h3>
        <Input placeholder="Naam" maxLength={100} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <Input type="email" placeholder="E-mailadres" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <label className="flex items-center gap-2 text-sm"><Switch checked={f.isAdmin} onCheckedChange={(c) => setF({ ...f, isAdmin: c })} /> Ook beheerder</label>
        <Button type="submit" disabled={busy}>Toevoegen</Button>
        <p className="text-xs text-muted-foreground">De medewerker ontvangt automatisch een e-mail om zelf een wachtwoord in te stellen.</p>
      </form>
      <div className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display uppercase tracking-wider text-primary mb-3">Personeel ({profiles.length})</h3>
        {profiles.map((p) => (
          <div key={p.id} className="flex items-center justify-between py-1.5 text-sm border-b border-border last:border-0">
            <span>{p.display_name} <span className="text-muted-foreground">{p.email}</span>{seen(p.id)}</span>
            <span className="flex">
              <Button size="icon" variant="ghost" onClick={() => sendReset(p)} aria-label="Wachtwoord-link sturen" title="Stuur wachtwoord-link"><KeyRound className="w-4 h-4" /></Button>
              {p.id !== me && <Button size="icon" variant="ghost" onClick={() => remove(p)} aria-label="Verwijderen"><Trash2 className="w-4 h-4" /></Button>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Urenregistratie ---------------- */
type WorkHour = { id: string; user_id: string; date: string; start_time: string; end_time: string; note: string | null };

const hoursOf = (w: WorkHour) => {
  const [sh, sm] = w.start_time.split(":").map(Number);
  const [eh, em] = w.end_time.split(":").map(Number);
  return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
};
const fmtH = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")} u`;

function MyHours({ user, profiles, isAdmin }: { user: User; profiles: Profile[]; isAdmin: boolean }) {
  const [rows, setRows] = useState<WorkHour[]>([]);
  const [form, setForm] = useState({ user_id: "", date: days()[0], start: "16:00", end: "22:00", note: "" });
  const [exportMonth, setExportMonth] = useState(() => format(new Date(), "yyyy-MM"));
  const [exporting, setExporting] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => format(new Date(), "yyyy-MM"));

  const load = useCallback(async () => {
    const all: WorkHour[] = [];
    for (let offset = 0; ; offset += 500) {
      const q = supabase.from("work_hours").select("*")
        .order("date", { ascending: false }).order("start_time").order("id")
        .range(offset, offset + 499);
      const { data, error } = isAdmin ? await q : await q.eq("user_id", user.id);
      if (error) { toast.error("Uren ophalen mislukt. Probeer het opnieuw."); return; }
      all.push(...((data ?? []) as WorkHour[]));
      if (!data || data.length < 500) break;
    }
    setRows(all);
  }, [user.id, isAdmin]);
  useEffect(() => { load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !form.user_id || form.user_id === user.id) return toast.error("Kies een medewerker");
    if (form.end <= form.start) return toast.error("Eindtijd moet na begintijd liggen");
    const { error } = await supabase.from("work_hours").insert({
      user_id: form.user_id, date: form.date, start_time: form.start, end_time: form.end, note: form.note.slice(0, 200) || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Uren opgeslagen");
    setForm({ ...form, note: "" });
    load();
  };
  const del = async (id: string) => { await supabase.from("work_hours").delete().eq("id", id); load(); };

  const exportCsv = async () => {
    if (!isAdmin || !/^\d{4}-(0[1-9]|1[0-2])$/.test(exportMonth)) return;
    setExporting(true);
    try {
      const from = `${exportMonth}-01`;
      const until = format(addMonths(new Date(`${from}T12:00:00`), 1), "yyyy-MM-dd");
      const all: WorkHour[] = [];
      // Fetch in batches so months with more than the default result limit are complete.
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from("work_hours")
          .select("id, user_id, date, start_time, end_time, note")
          .gte("date", from).lt("date", until)
          .order("date").order("start_time").order("id")
          .range(offset, offset + 499);
        if (error) throw error;
        all.push(...((data ?? []) as WorkHour[]));
        if (!data || data.length < 500) break;
      }
      if (!all.length) { toast.info("Geen geregistreerde uren in deze maand"); return; }

      // Quote all cells and neutralize spreadsheet formulas in staff-provided text.
      const cell = (value: string) => {
        const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
        return `"${safe.replace(/"/g, '""')}"`;
      };
      const header = ["Medewerker", "E-mailadres", "Datum", "Begintijd", "Eindtijd", "Uren (decimaal)", "Opmerking"];
      const lines = all.map((r) => {
        const person = profiles.find((p) => p.id === r.user_id);
        return [person?.display_name ?? "Onbekend", person?.email ?? "", r.date, t5(r.start_time), t5(r.end_time), hoursOf(r).toFixed(2).replace(".", ","), r.note ?? ""].map(cell).join(";");
      });
      const blob = new Blob(["\uFEFF", header.map(cell).join(";"), "\r\n", lines.join("\r\n"), "\r\n"], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `gewerkte-uren-${exportMonth}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error("Exporteren mislukt. Probeer het opnieuw."); }
    finally { setExporting(false); }
  };

  const name = (id: string) => profiles.find((p) => p.id === id)?.display_name ?? "—";
  const today = days()[0];
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");
  const monthStart = format(new Date(), "yyyy-MM-01");
  const mine = rows.filter((r) => r.user_id === user.id);
  const sum = (list: WorkHour[]) => list.reduce((a, r) => a + hoursOf(r), 0);
  const totDay = sum(mine.filter((r) => r.date === today));
  const totWeek = sum(mine.filter((r) => r.date >= weekStart));
  const totMonth = sum(mine.filter((r) => r.date >= monthStart));
  const monthRows = rows.filter((r) => r.date.startsWith(viewMonth));
  const monthlyTotals = monthlyWorkedMinutes(rows, viewMonth);
  const monthlyStaff = [...new Set([
    ...profiles.filter((p) => p.id !== user.id).map((p) => p.id),
    ...monthlyTotals.keys(),
  ])].sort((a, b) => name(a).localeCompare(name(b), "nl"));

  return (
    <div className="space-y-6">
      {!isAdmin && <div className="grid grid-cols-3 gap-3">
        {[["Vandaag", totDay], ["Deze week", totWeek], ["Deze maand", totMonth]].map(([label, v]) => (
          <div key={label as string} className="rounded-xl border border-border bg-card p-4 text-center">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
            <div className="font-display text-2xl text-primary mt-1">{fmtH(v as number)}</div>
          </div>
        ))}
      </div>}

      {isAdmin && (
        <form onSubmit={add} className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h3 className="font-display uppercase tracking-wider text-primary">Uren invoeren</h3>
          <select aria-label="Medewerker" required className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
            <option value="">Kies medewerker…</option>
            {profiles.filter((p) => p.id !== user.id).map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
          </select>
          <div className="flex flex-wrap gap-2">
            <Input type="date" className="w-40" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
            <Input type="time" step={900} className="w-28" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} required />
            <span className="self-center text-muted-foreground">–</span>
            <Input type="time" step={900} className="w-28" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} required />
          </div>
          <Input placeholder="Opmerking (optioneel)" maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <Button type="submit" disabled={!form.user_id}><Plus className="w-4 h-4" /> Opslaan</Button>
        </form>
      )}

      {isAdmin && (
        <div className="flex flex-wrap items-end gap-3 border-y border-border py-4">
          <div className="space-y-2">
            <Label htmlFor="export-month">Maand voor salarisverwerking</Label>
            <Input id="export-month" type="month" className="w-44" value={exportMonth} onChange={(e) => setExportMonth(e.target.value)} />
          </div>
          <Button type="button" variant="outline" onClick={exportCsv} disabled={exporting || !exportMonth}>
            <Download className="w-4 h-4" /> {exporting ? "Exporteren…" : "Download CSV"}
          </Button>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="font-display uppercase tracking-wider text-primary">Geregistreerde uren</h3>
          <Input aria-label="Maand" type="month" className="w-44" value={viewMonth} onChange={(e) => setViewMonth(e.target.value || format(new Date(), "yyyy-MM"))} />
        </div>
        {monthRows.length > 0 && <p className="text-sm text-muted-foreground mb-2">Totaal deze maand: <span className="text-foreground font-medium">{fmtH(sum(monthRows))}</span></p>}
        {isAdmin && monthlyStaff.length > 0 && (
          <section aria-label="Maandtotalen per medewerker" className="mb-5">
            <h4 className="font-display uppercase text-primary mb-2">Maandtotalen per medewerker</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6">
              {monthlyStaff.map((id) => (
                <div key={id} className="flex items-center justify-between gap-3 border-b border-border py-3 text-sm min-w-0">
                  <span className="font-medium break-words min-w-0">{name(id)}</span>
                  <span className="text-primary font-semibold tabular-nums whitespace-nowrap">{fmtH((monthlyTotals.get(id) ?? 0) / 60)}</span>
                </div>
              ))}
            </div>
          </section>
        )}
        {!monthRows.length && <p className="text-sm text-muted-foreground">Geen uren geregistreerd in deze maand.</p>}
        {monthRows.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-2 py-1.5 text-sm border-b border-border last:border-0">
            <span className="capitalize">{nice(r.date)}</span>
            <span className="text-muted-foreground">
              {isAdmin && <span className="text-foreground font-medium mr-2">{name(r.user_id)}</span>}
              {t5(r.start_time)}–{t5(r.end_time)} · {fmtH(hoursOf(r))}{r.note && ` · ${r.note}`}
            </span>
            {isAdmin && <Button size="icon" variant="ghost" onClick={() => del(r.id)} aria-label="Verwijderen"><Trash2 className="w-4 h-4" /></Button>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Pagina ---------------- */
const Personeel = () => {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState("");
  const [focusAgendaId, setFocusAgendaId] = useState<string | null>(null);
  const [quoteAgendaId, setQuoteAgendaId] = useState<string | null>(null);
  const [roleReady, setRoleReady] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [recovery, setRecovery] = useState(false);
  const [newPw, setNewPw] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      setUser(s?.user ?? null);
      if (e === "PASSWORD_RECOVERY") setRecovery(true);
    });
    // Eigen herstel-link uit de e-mail: /#/personeel?recovery_token=...
    const hashQuery = window.location.hash.split("?")[1] ?? "";
    const recoveryToken = new URLSearchParams(hashQuery).get("recovery_token");
    if (recoveryToken) {
      supabase.auth.verifyOtp({ token_hash: recoveryToken, type: "recovery" }).then(({ error }) => {
        if (error) toast.error("Deze link is verlopen of al gebruikt — vraag een nieuwe aan");
        else setRecovery(true);
        window.history.replaceState(null, "", `${window.location.pathname}#/personeel`);
        setReady(true);
      });
    } else {
      supabase.auth.getUser().then(({ data }) => { setUser(data.user); setReady(true); });
    }
    return () => sub.subscription.unsubscribe();
  }, []);

  const saveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPw });
    setPwBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Wachtwoord ingesteld — je bent nu ingelogd");
    setRecovery(false);
    setNewPw("");
  };

  const loadProfiles = useCallback(async () => {
    const { data } = await supabase.from("profiles").select("id, display_name, email").order("display_name");
    setProfiles((data ?? []) as Profile[]);
  }, []);

  useEffect(() => {
    if (!user) { setRoleReady(false); setIsAdmin(false); return; }
    let active = true;
    setRoleReady(false);
    supabase.from("user_roles").select("role").eq("user_id", user.id).then(({ data, error }) => {
      if (!active) return;
      if (error) { toast.error("Je toegangsrechten konden niet worden geladen"); return; }
      setIsAdmin(!!data?.some((r) => r.role === "admin"));
      setRoleReady(true);
    });
    loadProfiles();
    return () => { active = false; };
  }, [user, loadProfiles]);

  const me = useMemo(() => profiles.find((p) => p.id === user?.id), [profiles, user]);

  useEffect(() => { document.title = "Personeel – Paviljoen Zuidlanden"; }, []);

  if (!ready) return null;
  if (recovery) return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <form onSubmit={saveNewPassword} className="w-full max-w-sm bg-card border border-border rounded-2xl p-8 shadow-sm space-y-5">
        <div>
          <h1 className="font-display text-3xl uppercase tracking-wider text-primary">Nieuw wachtwoord</h1>
          <p className="text-sm text-muted-foreground mt-1">Kies een nieuw wachtwoord voor je account</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="newpw">Nieuw wachtwoord</Label>
          <Input id="newpw" type="password" minLength={8} value={newPw} onChange={(e) => setNewPw(e.target.value)} required />
        </div>
        <Button type="submit" className="w-full" disabled={pwBusy}>Wachtwoord instellen</Button>
      </form>
    </div>
  );
  if (!user) return <Login />;
  if (!roleReady) return <div className="min-h-screen bg-background" />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <span className="font-display uppercase tracking-[0.2em] text-primary">Paviljoen · Personeel</span>
          <span className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline text-muted-foreground">{me?.display_name}</span>
            <Button size="sm" variant="outline" onClick={() => supabase.auth.signOut()}><LogOut className="w-4 h-4" /> Uitloggen</Button>
          </span>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-8">
        {!isAdmin && <AvailReminder user={user} onGo={() => setTab("beschikbaarheid")} />}
        <Tabs value={tab || (isAdmin ? "planner" : "beschikbaarheid")} onValueChange={setTab}>
          <TabsList className="mb-6 flex-wrap h-auto">
            {!isAdmin && <TabsTrigger value="beschikbaarheid">Mijn beschikbaarheid</TabsTrigger>}
            {!isAdmin && <TabsTrigger value="rooster">Rooster</TabsTrigger>}
            {isAdmin && <TabsTrigger value="planner">Rooster maken</TabsTrigger>}
            <TabsTrigger value="uren">{isAdmin ? "Urenregistratie" : "Mijn uren"}</TabsTrigger>
            {isAdmin && <TabsTrigger value="personeel">Personeel</TabsTrigger>}
            {isAdmin && <TabsTrigger value="aanmeldingen">Aanmeldingen</TabsTrigger>}
            {isAdmin && <TabsTrigger value="agenda">Interne agenda</TabsTrigger>}
            {isAdmin && <TabsTrigger value="offertes">Offertes</TabsTrigger>}
          </TabsList>
          {!isAdmin && <TabsContent value="beschikbaarheid"><Availability user={user} /></TabsContent>}
          {!isAdmin && <TabsContent value="rooster"><MySchedule user={user} profiles={profiles} /></TabsContent>}
          <TabsContent value="uren"><MyHours user={user} profiles={profiles} isAdmin={isAdmin} /></TabsContent>
          {isAdmin && <TabsContent value="planner"><MissingAvail profiles={profiles} me={user.id} /><Planner profiles={profiles} onOpenAgenda={(id) => { setFocusAgendaId(id); setTab("agenda"); }} /></TabsContent>}
          {isAdmin && <TabsContent value="personeel"><StaffAdmin profiles={profiles} reload={loadProfiles} me={user.id} /></TabsContent>}
          {isAdmin && <TabsContent value="aanmeldingen"><MailTest /><Signups /></TabsContent>}
          {isAdmin && <TabsContent value="agenda"><InternalAgenda focusId={focusAgendaId} onQuote={(id) => { setQuoteAgendaId(id); setTab("offertes"); }} /></TabsContent>}
          {isAdmin && <TabsContent value="offertes"><Quotes agendaRequest={quoteAgendaId} onHandled={() => setQuoteAgendaId(null)} onOpenAgenda={(id) => { setFocusAgendaId(id); setTab("agenda"); }} /></TabsContent>}
        </Tabs>
      </main>
    </div>
  );
};

export default Personeel;
