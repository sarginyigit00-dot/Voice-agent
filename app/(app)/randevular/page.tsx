"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { useLang } from "@/components/i18n/language-provider";
import { AGENTS, demoAppointments, type Agent } from "@/lib/demo/data";
import {
  fetchAppointments,
  cancelAppointment,
  markAttendance,
  createAppointment,
  fetchAvailableSlots,
  rescheduleAppointment,
  type Appointment,
  type AvailableSlot,
} from "@/lib/appointments/queries";
import { fetchAgents } from "@/lib/agents/queries";
import { fetchKnowledge } from "@/lib/clinics/knowledge-queries";
import type { ClinicKnowledge } from "@/lib/clinics/knowledge-shape";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { useSession } from "@/components/auth/session";
import { cn } from "@/lib/utils";
import { callerLabel } from "@/lib/calls/display";

type Filter = "upcoming" | "past" | "cancelled" | "all";

/**
 * /randevular — the appointments the agent actually booked.
 *
 * Until now the booking data had nowhere to land: calls were logged, Cal.com
 * was written to, and the clinic had no screen showing what had been booked or
 * any way to undo it. This is that screen, backed by the `appointments` table
 * (supabase/schema.sql) both booking paths write to.
 *
 * Cancelling goes through /api/appointments/cancel, which cancels on Cal.com
 * before touching our row — so what this page shows matches the real calendar.
 */
export default function AppointmentsPage() {
  const { lang } = useLang();
  const { demo } = useSession();
  const live = isSupabaseConfigured && !demo;

  // null = still loading. Deliberately not seeded with demo rows: showing
  // invented appointments for a second and then swapping them for the real
  // (possibly empty) list is how a clinic misreads its own schedule.
  const [rows, setRows] = useState<Appointment[] | null>(null);
  const [agents, setAgents] = useState<Agent[]>(AGENTS);
  const [isDemoData, setIsDemoData] = useState(false);
  const [filter, setFilter] = useState<Filter>("upcoming");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState(false);
  // Cancelling removes the booking from the calendar too, so it takes a second, explicit click.
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [slots, setSlots] = useState<AvailableSlot[] | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  // "New appointment" form. `newSlots` is the same Cal.com list the reschedule picker uses.
  const [creating, setCreating] = useState(false);
  const [newSlots, setNewSlots] = useState<AvailableSlot[] | null>(null);
  const [newSlotsError, setNewSlotsError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", notes: "", service: "", doctor: "", start: "" });
  // The clinic's own /klinik lists feed the service and doctor pickers.
  const [knowledge, setKnowledge] = useState<ClinicKnowledge | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // "Now" is genuinely time-dependent, so it is captured once when the list
  // loads rather than read during render — reading the clock while rendering
  // is impure and would also differ between the server and client passes.
  const [now, setNow] = useState(0);

  useEffect(() => {
    let alive = true;

    (async () => {
      if (live) {
        const [appointments, loadedAgents] = await Promise.all([fetchAppointments(), fetchAgents()]);
        if (!alive) return;
        if (loadedAgents?.length) setAgents(loadedAgents);
        if (appointments) {
          setRows(appointments);
          setIsDemoData(false);
          setNow(Date.now());
          return;
        }
      }
      if (!alive) return;
      setRows(demoAppointments() as Appointment[]);
      setIsDemoData(true);
      setNow(Date.now());
    })();

    return () => {
      alive = false;
    };
  }, [live]);

  const L = {
    title: lang === "tr" ? "Randevular" : "Appointments",
    sub: lang === "tr" ? "Ajanın aldığı randevular — takvimdekiyle birebir." : "What the agent booked — mirrored from the calendar.",
    upcoming: lang === "tr" ? "Yaklaşan" : "Upcoming",
    past: lang === "tr" ? "Geçmiş" : "Past",
    cancelled: lang === "tr" ? "İptal" : "Cancelled",
    all: lang === "tr" ? "Tümü" : "All",
    empty: lang === "tr" ? "Bu filtrede randevu yok." : "No appointments in this filter.",
    loading: lang === "tr" ? "Yükleniyor…" : "Loading…",
    demoBadge: lang === "tr" ? "Demo verisi" : "Demo data",
    patient: lang === "tr" ? "Hasta" : "Patient",
    when: lang === "tr" ? "Tarih" : "When",
    agent: lang === "tr" ? "Ajan" : "Agent",
    status: lang === "tr" ? "Durum" : "Status",
    phone: lang === "tr" ? "Telefon" : "Phone",
    email: lang === "tr" ? "E-posta" : "Email",
    bookedVia: lang === "tr" ? "Nasıl alındı" : "Booked via",
    inCall: lang === "tr" ? "Görüşme sırasında" : "During the call",
    postCall: lang === "tr" ? "Görüşme sonrası" : "After the call",
    manual: lang === "tr" ? "Panelden" : "From the panel",
    newAppt: lang === "tr" ? "Yeni randevu" : "New appointment",
    openGoogle: lang === "tr" ? "Google Takvim'de aç" : "Open in Google Calendar",
    openGoogleDay: lang === "tr" ? "Bu günü Google Takvim'de aç" : "Open this day in Google Calendar",
    fName: lang === "tr" ? "Hasta adı" : "Patient name",
    fPhone: lang === "tr" ? "Telefon" : "Phone",
    fEmail: lang === "tr" ? "E-posta (isteğe bağlı)" : "Email (optional)",
    fNotes: lang === "tr" ? "Not (isteğe bağlı)" : "Note (optional)",
    service: lang === "tr" ? "Hizmet" : "Service",
    doctor: lang === "tr" ? "Doktor" : "Doctor",
    fService: lang === "tr" ? "Hizmet (isteğe bağlı)" : "Service (optional)",
    fDoctor: lang === "tr" ? "Doktor (isteğe bağlı)" : "Doctor (optional)",
    fNone: lang === "tr" ? "Seçilmedi" : "Not set",
    fSlot: lang === "tr" ? "Saat seçin" : "Pick a time",
    fSave: lang === "tr" ? "Randevuyu oluştur" : "Create appointment",
    fSaving: lang === "tr" ? "Oluşturuluyor…" : "Creating…",
    fNeedSlot: lang === "tr" ? "Lütfen bir saat seçin." : "Please pick a time.",
    fNeedName: lang === "tr" ? "Ad ve telefon gerekli." : "Name and phone are required.",
    fHint: lang === "tr" ? "Hastaya bu numaradan ulaşılır." : "This is the number the patient is reached on.",
    calendarRef: lang === "tr" ? "Takvim kaydı" : "Calendar ref",
    callRef: lang === "tr" ? "Arama kaydı" : "Call ref",
    cancel: lang === "tr" ? "Randevuyu iptal et" : "Cancel appointment",
    cancelling: lang === "tr" ? "İptal ediliyor…" : "Cancelling…",
    cancelledOn: lang === "tr" ? "İptal edildi" : "Cancelled",
    demoCancelHint: lang === "tr" ? "Demo modda iptal ve erteleme yapılamaz." : "Cancelling and rescheduling are disabled in demo mode.",
    booked: lang === "tr" ? "Onaylı" : "Booked",
    completed: lang === "tr" ? "Geldi" : "Attended",
    noShow: lang === "tr" ? "Gelmedi" : "No-show",
    awaiting: lang === "tr" ? "İşaretlenmedi" : "Unmarked",
    undo: lang === "tr" ? "Geri al" : "Undo",
    didAttend: lang === "tr" ? "Hasta geldi mi?" : "Did the patient come?",
    close: lang === "tr" ? "Kapat" : "Close",
    reschedule: lang === "tr" ? "Ertele" : "Reschedule",
    rescheduling: lang === "tr" ? "Erteleniyor…" : "Rescheduling…",
    pickNewTime: lang === "tr" ? "Yeni bir saat seçin" : "Pick a new time",
    loadingSlots: lang === "tr" ? "Uygun saatler yükleniyor…" : "Loading open slots…",
    noSlots: lang === "tr" ? "Önümüzdeki 7 gün için boş yer görünmüyor." : "No openings in the next 7 days.",
    dismiss: lang === "tr" ? "Vazgeç" : "Cancel",
    confirmCancel: lang === "tr" ? "Bu randevu iptal edilsin mi? Takvimden de silinir." : "Cancel this appointment? It's removed from the calendar too.",
    yesCancel: lang === "tr" ? "Evet, iptal et" : "Yes, cancel",
  };

  const filtered = useMemo(() => {
    if (!rows) return [];
    const list = rows.filter((r) => {
      const starts = Date.parse(r.startsAt);
      if (filter === "cancelled") return r.status === "cancelled";
      if (filter === "upcoming") return r.status === "booked" && starts >= now;
      if (filter === "past") return r.status !== "cancelled" && starts < now;
      return true;
    });
    // Upcoming reads soonest-first; everything else reads most-recent-first.
    return filter === "upcoming" ? list : [...list].reverse();
  }, [rows, filter, now]);

  const agentName = (id: string | null) => agents.find((a) => a.id === id)?.name ?? "—";

  const fmtDate = (iso: string) =>
    new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", {
      day: "numeric",
      month: "short",
      weekday: "short",
    }).format(new Date(iso));

  const fmtTime = (iso: string) =>
    new Intl.DateTimeFormat(lang === "tr" ? "tr-TR" : "en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));

  // Google Calendar's day view; Cal.com doesn't hand us the Google event id, so the day is as close as we get.
  const googleDayUrl = (iso?: string) => {
    const d = iso ? new Date(iso) : new Date();
    return `https://calendar.google.com/calendar/r/day/${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  };

  const open = rows?.find((r) => r.id === openId) ?? null;

  // Opening a row or closing the drawer must not leave a stale "pick a new
  // time" panel showing on whatever appointment comes next.
  const selectAppointment = (id: string | null) => {
    setOpenId(id);
    setRescheduling(false);
    setConfirmCancel(false);
    setSlots(null);
    setSlotsError(null);
  };

  const handleCancel = async (appointment: Appointment) => {
    setError(null);
    if (isDemoData) {
      setError(L.demoCancelHint);
      return;
    }
    setBusyId(appointment.id);
    const result = await cancelAppointment(appointment.id);
    setBusyId(null);

    if (!result.ok) {
      setError(result.error ?? "İptal başarısız.");
      return;
    }
    setRows((list) =>
      (list ?? []).map((r) =>
        r.id === appointment.id ? { ...r, status: "cancelled", cancelledAt: new Date().toISOString() } : r,
      ),
    );
  };

  const handleAttendance = async (appointment: Appointment, status: "completed" | "no_show" | "booked") => {
    setError(null);
    if (isDemoData) {
      setError(L.demoCancelHint);
      return;
    }
    setBusyId(appointment.id);
    const result = await markAttendance(appointment.id, status);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? "Kaydedilemedi.");
      return;
    }
    setRows((list) => (list ?? []).map((r) => (r.id === appointment.id ? { ...r, status } : r)));
  };

  const openCreate = async () => {
    setError(null);
    setFormError(null);
    if (isDemoData) {
      setError(L.demoCancelHint);
      return;
    }
    setForm({ name: "", phone: "", email: "", notes: "", service: "", doctor: "", start: "" });
    setCreating(true);
    setNewSlotsError(null);
    if (!knowledge) fetchKnowledge().then((k) => k && setKnowledge(k));
    const result = await fetchAvailableSlots();
    if (!result.ok) setNewSlotsError(result.error ?? "Uygun saatler alınamadı.");
    setNewSlots(result.slots);
  };

  // Each doctor may keep their own diary, so the open hours follow the pick.
  const changeDoctor = async (doctor: string) => {
    setForm((f) => ({ ...f, doctor, start: "" }));
    setNewSlotsError(null);
    setNewSlots(null);
    const result = await fetchAvailableSlots(7, doctor || null);
    if (!result.ok) setNewSlotsError(result.error ?? "Uygun saatler alınamadı.");
    setNewSlots(result.slots);
  };

  const handleCreate = async () => {
    setFormError(null);
    if (!form.name.trim() || !form.phone.trim()) return setFormError(L.fNeedName);
    if (!form.start) return setFormError(L.fNeedSlot);
    setSaving(true);
    const result = await createAppointment({
      name: form.name,
      phone: form.phone,
      email: form.email || undefined,
      notes: form.notes || undefined,
      service: form.service || undefined,
      doctor: form.doctor || undefined,
      start: form.start,
    });
    if (!result.ok) {
      setSaving(false);
      setFormError(result.error ?? "Randevu oluşturulamadı.");
      return;
    }
    // Refetch: the new row's id, agent and normalized phone all come from the server.
    const fresh = await fetchAppointments();
    if (fresh) setRows(fresh);
    setNow(Date.now());
    setSaving(false);
    setCreating(false);
  };

  const startReschedule = async () => {
    setError(null);
    if (isDemoData) {
      setError(L.demoCancelHint);
      return;
    }
    setRescheduling(true);
    setSlotsError(null);
    if (slots === null) {
      // The appointment's own doctor decides which diary the new time comes from.
      const result = await fetchAvailableSlots(7, open?.doctor ?? null);
      if (!result.ok) setSlotsError(result.error ?? "Uygun saatler alınamadı.");
      setSlots(result.slots);
    }
  };

  const handleReschedule = async (appointment: Appointment, slot: AvailableSlot) => {
    setError(null);
    setBusyId(appointment.id);
    const result = await rescheduleAppointment(appointment.id, slot.start);
    setBusyId(null);

    if (!result.ok) {
      setError(result.error ?? "Erteleme başarısız.");
      return;
    }
    setRows((list) =>
      (list ?? []).map((r) =>
        r.id === appointment.id
          ? { ...r, startsAt: result.startsAt ?? slot.start, bookingUid: result.bookingUid ?? r.bookingUid }
          : r,
      ),
    );
    setRescheduling(false);
    setSlots(null);
  };

  const counts = {
    upcoming: rows?.filter((r) => r.status === "booked" && Date.parse(r.startsAt) >= now).length ?? 0,
    past: rows?.filter((r) => r.status !== "cancelled" && Date.parse(r.startsAt) < now).length ?? 0,
    cancelled: rows?.filter((r) => r.status === "cancelled").length ?? 0,
    all: rows?.length ?? 0,
  };

  const statusBadge = (r: Appointment) => {
    if (r.status === "cancelled") return { label: L.cancelledOn, color: "var(--color-missed)" };
    if (r.status === "completed") return { label: L.completed, color: "var(--color-booked)" };
    if (r.status === "no_show") return { label: L.noShow, color: "var(--color-missed)" };
    // Still "booked" but the time has passed: waiting for staff to mark it.
    if (Date.parse(r.startsAt) < now) return { label: L.awaiting, color: "var(--color-muted-foreground)" };
    return { label: L.booked, color: "var(--color-booked)" };
  };

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "upcoming", label: L.upcoming },
    { key: "past", label: L.past },
    { key: "cancelled", label: L.cancelled },
    { key: "all", label: L.all },
  ];

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[20px] font-bold tracking-tight">{L.title}</h1>
          <p className="text-[13px] text-muted-foreground">{L.sub}</p>
        </div>
        <div className="flex items-center gap-2">
          {isDemoData && (
            <span className="rounded px-2 py-1 font-mono text-[10px] uppercase tracking-wider" style={{ background: "var(--color-muted)", color: "var(--color-muted-foreground)" }}>
              {L.demoBadge}
            </span>
          )}
          {!isDemoData && (
            <a
              href={googleDayUrl()}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={L.openGoogle}
              className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-[12.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Icon name="external-link" className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{L.openGoogle}</span>
            </a>
          )}
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-md border border-violet/50 bg-violet-soft px-3 py-1.5 text-[12.5px] font-semibold text-violet transition-colors hover:bg-violet-soft/70"
          >
            <Icon name="calendar-clock" className="h-3.5 w-3.5" />
            {L.newAppt}
          </button>
        </div>
      </div>

      {/* filters — scrollable so six chips never overflow a narrow phone */}
      <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={cn(
              "shrink-0 rounded-md border px-2.5 py-1.5 font-mono text-[11px] transition-colors",
              filter === f.key ? "border-violet/50 bg-violet-soft text-violet" : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label} <span className="tabular-nums opacity-70">{counts[f.key]}</span>
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-md border px-3 py-2 text-[12px]" style={{ borderColor: "color-mix(in oklch, var(--color-destructive) 40%, transparent)", color: "var(--color-destructive)" }}>
          {error}
        </p>
      )}

      <div className="rounded-lg border border-border bg-card/30">
        {/* desktop column headers */}
        <div className="hidden border-b border-border px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground md:grid md:grid-cols-[150px_1fr_130px_110px_28px] md:gap-3">
          <span>{L.when}</span>
          <span>{L.patient}</span>
          <span>{L.agent}</span>
          <span>{L.status}</span>
          <span />
        </div>

        {rows === null ? (
          <p className="px-3 py-8 text-center text-[12.5px] text-muted-foreground">{L.loading}</p>
        ) : filtered.length === 0 ? (
          <p className="px-3 py-8 text-center text-[12.5px] text-muted-foreground">{L.empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((r) => {
              const cancelled = r.status === "cancelled";
              const badge = statusBadge(r);
              return (
                <li key={r.id}>
                  <button
                    onClick={() => selectAppointment(r.id)}
                    className="grid w-full grid-cols-1 gap-1 px-3 py-2.5 text-left transition-colors hover:bg-muted/40 md:grid-cols-[150px_1fr_130px_110px_28px] md:items-center md:gap-3"
                  >
                    <span className="font-mono text-[11.5px] tabular-nums">
                      <span className={cn(cancelled && "line-through opacity-60")}>{fmtDate(r.startsAt)}</span>{" "}
                      <span className={cn("font-semibold", cancelled && "line-through opacity-60")}>{fmtTime(r.startsAt)}</span>
                    </span>

                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold leading-tight">{callerLabel(r.attendeeName, lang)}</span>
                      <span className="block truncate font-mono text-[10.5px] text-muted-foreground md:hidden">
                        {[r.attendeePhone ?? "—", r.service, r.doctor, agentName(r.agentId)].filter(Boolean).join(" · ")}
                      </span>
                      <span className="hidden truncate font-mono text-[10.5px] text-muted-foreground md:block">
                        {[r.attendeePhone ?? "—", r.service, r.doctor].filter(Boolean).join(" · ")}
                      </span>
                    </span>

                    <span className="hidden truncate font-mono text-[11px] text-muted-foreground md:block">
                      {agentName(r.agentId)}
                    </span>

                    <span
                      className="inline-flex w-fit items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider"
                      style={{
                        color: badge.color,
                        background: `color-mix(in oklch, ${badge.color} 14%, transparent)`,
                      }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: badge.color }} />
                      {badge.label}
                    </span>

                    <Icon name="chevron-right" className="hidden h-3.5 w-3.5 text-muted-foreground md:block" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* new appointment drawer */}
      {creating && (
        <div className="fixed inset-0 z-50 flex justify-end bg-background/70 backdrop-blur-sm" onClick={() => !saving && setCreating(false)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={L.newAppt}
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-md overflow-y-auto border-l border-border bg-card p-4"
          >
            <header className="flex items-start justify-between gap-3">
              <h2 className="font-display text-[16px] font-bold">{L.newAppt}</h2>
              <button onClick={() => setCreating(false)} aria-label={L.close} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-muted">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </header>

            <div className="mt-4 space-y-3">
              {(
                [
                  ["name", L.fName, "text"],
                  ["phone", L.fPhone, "tel"],
                  ["email", L.fEmail, "email"],
                  ["notes", L.fNotes, "text"],
                ] as const
              ).map(([key, label, type]) => (
                <label key={key} className="block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
                  <input
                    type={type}
                    value={form[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-[13px] outline-none focus:border-violet/50"
                  />
                </label>
              ))}
              <p className="text-[11px] text-muted-foreground">{L.fHint}</p>

              {(
                [
                  ["service", L.fService, (knowledge?.services ?? []).map((s) => s.name)],
                  ["doctor", L.fDoctor, (knowledge?.doctors ?? []).map((d) => [d.title, d.name].filter(Boolean).join(" "))],
                ] as const
              ).map(([key, label, options]) =>
                options.length ? (
                  <label key={key} className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
                    <select
                      value={form[key]}
                      onChange={(e) =>
                        key === "doctor" ? changeDoctor(e.target.value) : setForm((f) => ({ ...f, [key]: e.target.value }))
                      }
                      className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-[13px] outline-none focus:border-violet/50"
                    >
                      <option value="">{L.fNone}</option>
                      {options.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </label>
                ) : null,
              )}

              <div>
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{L.fSlot}</p>
                {newSlots === null ? (
                  <p className="py-3 text-center text-[12px] text-muted-foreground">{L.loadingSlots}</p>
                ) : newSlotsError ? (
                  <p className="text-[12px]" style={{ color: "var(--color-destructive)" }}>{newSlotsError}</p>
                ) : newSlots.length === 0 ? (
                  <p className="py-3 text-center text-[12px] text-muted-foreground">{L.noSlots}</p>
                ) : (
                  <ul className="grid max-h-64 grid-cols-2 gap-1.5 overflow-y-auto">
                    {newSlots.map((slot) => (
                      <li key={slot.start}>
                        <button
                          onClick={() => setForm((f) => ({ ...f, start: slot.start }))}
                          aria-pressed={form.start === slot.start}
                          className={cn(
                            "w-full rounded-md border px-2 py-1.5 text-left font-mono text-[11px] transition-colors",
                            form.start === slot.start
                              ? "border-violet/50 bg-violet-soft text-violet"
                              : "border-border hover:border-violet/50 hover:text-violet",
                          )}
                        >
                          {slot.spoken}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {formError && (
                <p className="text-[12px]" style={{ color: "var(--color-destructive)" }}>{formError}</p>
              )}

              <button
                onClick={handleCreate}
                disabled={saving}
                className="w-full rounded-md bg-violet px-3 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
              >
                {saving ? L.fSaving : L.fSave}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* detail drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-background/70 backdrop-blur-sm" onClick={() => selectAppointment(null)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={L.title}
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-md overflow-y-auto border-l border-border bg-card p-4"
          >
            <header className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[16px] font-bold">{callerLabel(open.attendeeName, lang)}</h2>
                <p className="font-mono text-[12px] text-muted-foreground">
                  {fmtDate(open.startsAt)} · {fmtTime(open.startsAt)}
                </p>
                {!isDemoData && (
                  <a
                    href={googleDayUrl(open.startsAt)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-[12px] text-violet hover:underline"
                  >
                    <Icon name="external-link" className="h-3 w-3" />
                    {L.openGoogleDay}
                  </a>
                )}
              </div>
              <button onClick={() => selectAppointment(null)} aria-label={L.close} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-muted">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </header>

            <dl className="mt-4 space-y-2.5">
              {[
                { k: L.phone, v: open.attendeePhone ?? "—" },
                { k: L.email, v: open.attendeeEmail ?? "—" },
                { k: L.service, v: open.service ?? "—" },
                { k: L.doctor, v: open.doctor ?? "—" },
                { k: L.agent, v: agentName(open.agentId) },
                { k: L.bookedVia, v: open.source === "in-call" ? L.inCall : open.source === "manual" ? L.manual : L.postCall },
                { k: L.calendarRef, v: open.bookingUid },
                { k: L.callRef, v: open.callId },
              ].map((row) => (
                <div key={row.k} className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-2">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{row.k}</dt>
                  <dd className="truncate font-mono text-[11.5px]">{row.v}</dd>
                </div>
              ))}
            </dl>

            {open.status === "cancelled" ? (
              <p className="mt-4 rounded-md border border-border px-3 py-2 text-[12px] text-muted-foreground">
                {L.cancelledOn}
                {open.cancelledAt ? ` · ${fmtDate(open.cancelledAt)} ${fmtTime(open.cancelledAt)}` : ""}
              </p>
            ) : open.status !== "booked" || Date.parse(open.startsAt) < now ? (
              <div className="mt-4 rounded-md border border-border p-3">
                {open.status === "booked" ? (
                  <>
                    <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{L.didAttend}</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleAttendance(open, "completed")}
                        disabled={busyId === open.id}
                        className="flex-1 rounded-md border px-3 py-2 text-[12.5px] font-semibold disabled:opacity-50"
                        style={{ borderColor: "color-mix(in oklch, var(--color-booked) 45%, transparent)", color: "var(--color-booked)" }}
                      >
                        {L.completed}
                      </button>
                      <button
                        onClick={() => handleAttendance(open, "no_show")}
                        disabled={busyId === open.id}
                        className="flex-1 rounded-md border px-3 py-2 text-[12.5px] font-semibold disabled:opacity-50"
                        style={{ borderColor: "color-mix(in oklch, var(--color-missed) 45%, transparent)", color: "var(--color-missed)" }}
                      >
                        {L.noShow}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold">{open.status === "completed" ? L.completed : L.noShow}</span>
                    <button
                      onClick={() => handleAttendance(open, "booked")}
                      disabled={busyId === open.id}
                      className="font-mono text-[10.5px] text-muted-foreground hover:text-foreground disabled:opacity-50"
                    >
                      {L.undo}
                    </button>
                  </div>
                )}
              </div>
            ) : rescheduling ? (
              <div className="mt-4 rounded-md border border-border p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{L.pickNewTime}</p>
                  <button
                    onClick={() => setRescheduling(false)}
                    className="font-mono text-[10.5px] text-muted-foreground hover:text-foreground"
                  >
                    {L.dismiss}
                  </button>
                </div>

                {slots === null ? (
                  <p className="py-3 text-center text-[12px] text-muted-foreground">{L.loadingSlots}</p>
                ) : slotsError ? (
                  <p className="text-[12px]" style={{ color: "var(--color-destructive)" }}>{slotsError}</p>
                ) : slots.length === 0 ? (
                  <p className="py-3 text-center text-[12px] text-muted-foreground">{L.noSlots}</p>
                ) : (
                  <ul className="grid max-h-64 grid-cols-2 gap-1.5 overflow-y-auto">
                    {slots.map((slot) => (
                      <li key={slot.start}>
                        <button
                          onClick={() => handleReschedule(open, slot)}
                          disabled={busyId === open.id}
                          className="w-full rounded-md border border-border px-2 py-1.5 text-left font-mono text-[11px] transition-colors hover:border-violet/50 hover:bg-violet-soft hover:text-violet disabled:opacity-50"
                        >
                          {slot.spoken}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : confirmCancel ? (
              <div className="mt-4 rounded-md border px-3 py-2.5" style={{ borderColor: "color-mix(in oklch, var(--color-destructive) 45%, transparent)" }}>
                <p className="text-[12.5px] text-foreground">{L.confirmCancel}</p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    onClick={() => setConfirmCancel(false)}
                    disabled={busyId === open.id}
                    className="flex-1 rounded-md border border-border px-3 py-2 text-[12.5px] font-semibold text-foreground transition-colors hover:border-violet/50 disabled:opacity-50"
                  >
                    {L.dismiss}
                  </button>
                  <button
                    onClick={() => handleCancel(open).finally(() => setConfirmCancel(false))}
                    disabled={busyId === open.id}
                    className="flex-1 rounded-md px-3 py-2 text-[12.5px] font-semibold text-white transition-opacity disabled:opacity-50"
                    style={{ background: "var(--color-destructive)" }}
                  >
                    {busyId === open.id ? L.cancelling : L.yesCancel}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex gap-2">
                <button
                  onClick={startReschedule}
                  disabled={busyId === open.id}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border px-3 py-2 text-[12.5px] font-semibold text-foreground transition-colors hover:border-violet/50 hover:text-violet disabled:opacity-50"
                >
                  <Icon name="calendar-clock" className="h-3.5 w-3.5" />
                  {L.reschedule}
                </button>
                <button
                  onClick={() => setConfirmCancel(true)}
                  disabled={busyId === open.id}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-[12.5px] font-semibold transition-colors disabled:opacity-50"
                  style={{ borderColor: "color-mix(in oklch, var(--color-destructive) 45%, transparent)", color: "var(--color-destructive)" }}
                >
                  <Icon name="calendar-x" className="h-3.5 w-3.5" />
                  {busyId === open.id ? L.cancelling : L.cancel}
                </button>
              </div>
            )}
            {isDemoData && open.status !== "cancelled" && (
              <p className="mt-2 text-[11px] text-muted-foreground">{L.demoCancelHint}</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
