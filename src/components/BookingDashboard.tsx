import { useMemo, useState } from 'react';
import {
  ArrowUpNarrowWide,
  CalendarRange,
  CircleUser,
  Hourglass,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatCard } from '@/components/dashboard/StatCard';
import { t } from '@/locales';
import type { EventKind, Sector } from '@/locales/types';
import { cn } from '@/lib/utils';

interface Entry {
  id: string;
  name: string;
}

interface Slot {
  id: string;
  name: string;
  capacity: number;
  confirmed: Entry[];
  waitlist: Entry[];
}

interface FeedItem {
  key: number;
  kind: EventKind;
  text: string;
  time: string;
}

const FEED_TONE: Record<EventKind, string> = {
  confirmed: 'bg-success',
  waitlisted: 'bg-warning',
  promoted: 'bg-primary',
  cancelled: 'bg-destructive',
};

const FEED_BADGE: Record<EventKind, 'success' | 'warning' | 'default' | 'destructive'> = {
  confirmed: 'success',
  waitlisted: 'warning',
  promoted: 'default',
  cancelled: 'destructive',
};

/**
 * Rellena los cupos iniciales tomando nombres de la bolsa del rubro sin
 * repetir, para que dos cupos distintos no muestren a la misma persona.
 */
function buildSlots(sector: Sector): Slot[] {
  let cursor = 0;
  const take = () => sector.names[cursor++ % sector.names.length]!;

  return sector.slots.map((seed) => ({
    id: seed.id,
    name: seed.name,
    capacity: seed.capacity,
    confirmed: Array.from({ length: seed.confirmed }, (_, i) => ({
      id: `${seed.id}-c-${i}`,
      name: take(),
    })),
    waitlist: Array.from({ length: seed.waitlist }, (_, i) => ({
      id: `${seed.id}-w-${i}`,
      name: take(),
    })),
  }));
}

export function BookingDashboard() {
  const [sectorKey, setSectorKey] = useState(t.sectors[0]!.key);
  const sector = t.sectors.find((s) => s.key === sectorKey) ?? t.sectors[0]!;

  const [slots, setSlots] = useState<Slot[]>(() => buildSlots(sector));
  // El segundo cupo arranca lleno y con lista de espera: es el caso que la
  // pieza existe para enseñar, así que es el que se abre por defecto.
  const [selectedId, setSelectedId] = useState('S-2');
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [guestNumber, setGuestNumber] = useState(1);

  const selected = slots.find((s) => s.id === selectedId) ?? slots[0]!;

  const stats = useMemo(() => {
    const confirmed = slots.reduce((n, s) => n + s.confirmed.length, 0);
    const waiting = slots.reduce((n, s) => n + s.waitlist.length, 0);
    const capacity = slots.reduce((n, s) => n + s.capacity, 0);
    return {
      slots: slots.length,
      confirmed,
      waiting,
      occupancy: capacity ? Math.round((confirmed / capacity) * 100) : 0,
    };
  }, [slots]);

  function now() {
    return new Date().toLocaleTimeString(t.lang === 'en' ? 'en-US' : 'es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  /** Los eventos llegan ya redactados; aquí solo se sellan con la hora. */
  function pushFeed(events: { kind: EventKind; text: string }[]) {
    if (!events.length) return;
    const time = now();
    setFeed((prev) =>
      [
        ...events.map((e, i) => ({ ...e, key: Date.now() + prev.length + i, time })).reverse(),
        ...prev,
      ].slice(0, 60),
    );
  }

  function changeSector(key: string) {
    const next = t.sectors.find((s) => s.key === key) ?? t.sectors[0]!;
    setSectorKey(key);
    setSlots(buildSlots(next));
    setSelectedId('S-2');
    setFeed([]);
    setGuestNumber(1);
  }

  /**
   * Reserva contra la capacidad real: si quedan lugares entra confirmado, y si
   * no, al final de la lista de espera con su posición.
   */
  function reserve() {
    const entry = { id: `g-${guestNumber}`, name: `${sector.guestPrefix} ${guestNumber}` };
    setGuestNumber((n) => n + 1);

    const events: { kind: EventKind; text: string }[] = [];
    let next: Slot;

    if (selected.confirmed.length < selected.capacity) {
      next = { ...selected, confirmed: [...selected.confirmed, entry] };
      events.push({ kind: 'confirmed', text: t.feed.messages.confirmed(entry.name, selected.name) });
    } else {
      next = { ...selected, waitlist: [...selected.waitlist, entry] };
      events.push({
        kind: 'waitlisted',
        text: t.feed.messages.waitlisted(entry.name, selected.name, next.waitlist.length),
      });
    }

    setSlots((prev) => prev.map((s) => (s.id === next.id ? next : s)));
    pushFeed(events);
  }

  /**
   * Cancelar un confirmado libera el lugar y asciende al primero de la espera
   * — el ascenso automático es justo lo que distingue a esta pieza. Cancelar a
   * alguien que estaba en la lista no asciende a nadie: el cupo no se movió.
   */
  function cancel(entryId: string) {
    const events: { kind: EventKind; text: string }[] = [];
    let next: Slot;

    const confirmedIndex = selected.confirmed.findIndex((e) => e.id === entryId);
    if (confirmedIndex >= 0) {
      const removed = selected.confirmed[confirmedIndex]!;
      const confirmed = selected.confirmed.filter((_, i) => i !== confirmedIndex);
      const waitlist = [...selected.waitlist];
      events.push({
        kind: 'cancelled',
        text: t.feed.messages.cancelled(removed.name, selected.name),
      });

      const promoted = waitlist.shift();
      if (promoted) {
        confirmed.push(promoted);
        events.push({
          kind: 'promoted',
          text: t.feed.messages.promoted(promoted.name, selected.name),
        });
      }
      next = { ...selected, confirmed, waitlist };
    } else {
      const waiting = selected.waitlist.find((e) => e.id === entryId);
      if (!waiting) return;
      events.push({
        kind: 'cancelled',
        text: t.feed.messages.cancelled(waiting.name, selected.name),
      });
      next = { ...selected, waitlist: selected.waitlist.filter((e) => e.id !== entryId) };
    }

    setSlots((prev) => prev.map((s) => (s.id === next.id ? next : s)));
    pushFeed(events);
  }

  const selectedRatio = (selected.confirmed.length / selected.capacity) * 100;
  const selectedFull = selected.confirmed.length >= selected.capacity;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t.page.title}</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">{t.page.lead}</p>
        </div>
        <Tabs value={sectorKey} onValueChange={changeSector}>
          <TabsList aria-label={t.header.sectorGroupLabel}>
            {t.sectors.map((s) => (
              <TabsTrigger key={s.key} value={s.key}>
                {s.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t.kpis.slots} value={stats.slots} icon={CalendarRange} />
        <StatCard label={t.kpis.confirmed} value={stats.confirmed} icon={CircleUser} tone="success" />
        <StatCard label={t.kpis.waitlist} value={stats.waiting} icon={Hourglass} tone="warning" />
        <StatCard label={t.kpis.occupancy} value={`${stats.occupancy}%`} icon={ArrowUpNarrowWide} />
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t.slots.title}</CardTitle>
            <CardDescription>{t.slots.lead}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2" role="radiogroup" aria-label={t.slots.title}>
              {slots.map((s) => {
                const ratio = (s.confirmed.length / s.capacity) * 100;
                const full = s.confirmed.length >= s.capacity;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={s.id === selected.id}
                      onClick={() => setSelectedId(s.id)}
                      className={cn(
                        'w-full rounded-lg border px-3 py-2.5 text-left transition-colors',
                        'focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]',
                        s.id === selected.id ? 'border-primary bg-primary/5' : 'hover:bg-accent/60',
                      )}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{s.name}</span>
                        {s.waitlist.length > 0 ? (
                          <Badge variant="warning">{t.slots.waitingCount(s.waitlist.length)}</Badge>
                        ) : full ? (
                          <Badge variant="secondary">{t.slots.full}</Badge>
                        ) : null}
                      </div>
                      <Progress
                        value={ratio}
                        indicatorClassName={full ? 'bg-warning' : 'bg-primary'}
                      />
                      <p className="text-muted-foreground tabular mt-1.5 text-xs">
                        {t.slots.confirmedOf(s.confirmed.length, s.capacity)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>{selected.name}</CardTitle>
            <CardDescription className="tabular">
              {t.detail.summary(selected.confirmed.length, selected.capacity, selected.waitlist.length)}
            </CardDescription>
            <CardAction>
              <Button onClick={reserve}>
                <UserPlus aria-hidden="true" />
                {t.detail.reserve}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <Progress
              value={selectedRatio}
              className="h-2.5"
              indicatorClassName={selectedFull ? 'bg-warning' : 'bg-primary'}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
                  {t.detail.confirmed}
                </p>
                <ul className="flex flex-col gap-1.5">
                  {selected.confirmed.length === 0 ? (
                    <li className="text-muted-foreground text-sm">{t.detail.emptyConfirmed}</li>
                  ) : (
                    selected.confirmed.map((e) => (
                      <li
                        key={e.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                      >
                        <span>{e.name}</span>
                        <button
                          type="button"
                          onClick={() => cancel(e.id)}
                          aria-label={`${t.detail.cancel}: ${e.name}`}
                          className="text-muted-foreground hover:text-destructive focus-visible:ring-ring/50 rounded transition-colors outline-none focus-visible:ring-[3px]"
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <div>
                <p className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
                  {t.detail.waitlist}
                </p>
                <ul className="flex flex-col gap-1.5">
                  {selected.waitlist.length === 0 ? (
                    <li className="text-muted-foreground text-sm">{t.detail.emptyWaitlist}</li>
                  ) : (
                    selected.waitlist.map((e, i) => (
                      <li
                        key={e.id}
                        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                      >
                        <span className="flex items-center gap-2">
                          <span className="bg-warning/15 text-warning tabular inline-flex size-5 items-center justify-center rounded-full text-[11px] font-semibold">
                            {i + 1}
                          </span>
                          {e.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => cancel(e.id)}
                          aria-label={`${t.detail.remove}: ${e.name}`}
                          className="text-muted-foreground hover:text-destructive focus-visible:ring-ring/50 rounded transition-colors outline-none focus-visible:ring-[3px]"
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 pb-0">
        <CardHeader className="pb-4">
          <CardTitle>{t.feed.title}</CardTitle>
          <CardDescription>{t.feed.lead}</CardDescription>
          {feed.length > 0 ? (
            <CardAction>
              <Button variant="ghost" size="sm" onClick={() => setFeed([])}>
                <Trash2 aria-hidden="true" />
                {t.feed.clear}
              </Button>
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent className="px-0">
          {feed.length === 0 ? (
            <p className="text-muted-foreground border-t px-6 py-8 text-center text-sm">
              {t.feed.empty}
            </p>
          ) : (
            <ul className="max-h-72 divide-y overflow-y-auto border-t">
              {feed.map((item) => (
                <li key={item.key} className="flex items-center gap-3 px-6 py-2.5 text-sm">
                  <span
                    className={cn('size-1.5 shrink-0 rounded-full', FEED_TONE[item.kind])}
                    aria-hidden="true"
                  />
                  <Badge variant={FEED_BADGE[item.kind]} className="shrink-0">
                    {t.feed.labels[item.kind]}
                  </Badge>
                  <span className="min-w-0">{item.text}</span>
                  <span className="text-muted-foreground tabular ml-auto shrink-0 text-xs">
                    {item.time}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
