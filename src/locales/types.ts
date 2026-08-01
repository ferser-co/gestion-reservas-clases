export interface SeedSlot {
  id: string;
  name: string;
  capacity: number;
  /** Confirmados y personas en espera con los que arranca la demo. */
  confirmed: number;
  waitlist: number;
}

export interface Sector {
  key: string;
  label: string;
  /** Cómo llama este rubro a lo que se reserva: clase, turno, sala. */
  unit: string;
  /** Nombre con el que entra cada reserva nueva, numerado ("Invitado 3"). */
  guestPrefix: string;
  /** Bolsa de nombres con la que se rellenan los cupos iniciales. */
  names: string[];
  slots: SeedSlot[];
}

export type EventKind = 'confirmed' | 'waitlisted' | 'promoted' | 'cancelled';

export interface Locale {
  lang: 'es' | 'en';
  meta: { title: string; description: string };
  header: {
    product: string;
    badge: string;
    backLabel: string;
    backHref: string;
    sectorGroupLabel: string;
  };
  page: { title: string; lead: string };
  kpis: { slots: string; confirmed: string; waitlist: string; occupancy: string };
  slots: {
    title: string;
    lead: string;
    confirmedOf: (confirmed: number, capacity: number) => string;
    waitingCount: (n: number) => string;
    full: string;
  };
  detail: {
    summary: (confirmed: number, capacity: number, waiting: number) => string;
    reserve: string;
    confirmed: string;
    waitlist: string;
    emptyConfirmed: string;
    emptyWaitlist: string;
    cancel: string;
    remove: string;
  };
  feed: {
    title: string;
    lead: string;
    empty: string;
    clear: string;
    messages: Record<EventKind, (name: string, slot: string, position?: number) => string>;
    labels: Record<EventKind, string>;
  };
  footer: { note: string; by: string; href: string };
  sectors: Sector[];
}
