// Capa de datos de CanchaGo. Usa Supabase si está configurado; si no, datos de demostración.
import { supabase } from './supabase';
import { Booking, Court, MOCK_BOOKINGS, MOCK_COURTS, getTimeSlots } from '../data/courts';
import { MOCK_OWNERS, Owner } from '../data/owners';

const DEFAULT_IMAGES: Record<Court['sport'], string> = {
  soccer: 'https://images.unsplash.com/photo-1556056504-5c7696c4c28d?w=800&q=80',
  basketball: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800&q=80',
  padel: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?w=800&q=80',
};

export const OPEN_HOURS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'];

const hhmm = (t: string) => t.slice(0, 5);
const hourOf = (t: string) => parseInt(t.slice(0, 2), 10);
const pad = (h: number) => `${String(h).padStart(2, '0')}:00`;

function rowToOwner(r: any): Owner {
  return { id: r.id, slug: r.slug, businessName: r.business_name, ownerName: r.owner_name, city: r.city, whatsapp: r.whatsapp ?? undefined };
}

function rowToCourt(r: any, owner?: Owner): Court {
  return {
    id: r.id,
    name: r.name,
    sport: r.sport,
    description: r.description ?? '',
    address: r.address ?? '',
    city: r.city ?? '',
    latitude: 0,
    longitude: 0,
    pricePerHour: Number(r.price_per_hour),
    rating: 0,
    reviewCount: 0,
    images: r.images?.length ? r.images : [DEFAULT_IMAGES[r.sport as Court['sport']]],
    amenities: r.amenities ?? [],
    openTime: hhmm(r.open_time),
    closeTime: hhmm(r.close_time),
    ownerId: r.owner_id,
    ownerName: owner?.businessName ?? '',
    featured: false,
    available: r.available,
  };
}

function rowToBooking(r: any, courts: Court[]): Booking {
  const court = courts.find(c => c.id === r.court_id);
  const start = hourOf(r.start_time);
  return {
    id: r.id,
    courtId: r.court_id,
    courtName: court?.name ?? 'Cancha',
    courtImage: court?.images[0] ?? '',
    sport: court?.sport ?? 'soccer',
    userId: '',
    userName: r.guest_name,
    userEmail: '',
    userPhone: r.guest_phone,
    date: r.date,
    startTime: pad(start),
    endTime: pad(start + r.hours),
    hours: r.hours,
    totalPrice: Number(r.total_price),
    status: r.status,
    paymentId: '',
    createdAt: r.created_at,
    qrCode: r.code,
  };
}

// Reservas creadas en modo demo (solo viven en esta pestaña del navegador)
const demoBookings: Booking[] = [];

export async function fetchOwnerBySlug(slug: string): Promise<Owner | null> {
  if (!supabase) return MOCK_OWNERS.find(o => o.slug === slug.toLowerCase()) ?? null;
  const { data, error } = await supabase.from('owners').select('*').eq('slug', slug.toLowerCase()).maybeSingle();
  if (error) throw error;
  return data ? rowToOwner(data) : null;
}

export async function fetchOwnerById(id: string): Promise<Owner | null> {
  if (!supabase) return MOCK_OWNERS.find(o => o.id === id) ?? null;
  const { data, error } = await supabase.from('owners').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? rowToOwner(data) : null;
}

export async function isSlugTaken(slug: string): Promise<boolean> {
  return (await fetchOwnerBySlug(slug)) !== null;
}

export async function fetchCourtsByOwner(ownerId: string): Promise<Court[]> {
  if (!supabase) return MOCK_COURTS.filter(c => c.ownerId === ownerId);
  const owner = await fetchOwnerById(ownerId);
  const { data, error } = await supabase.from('courts').select('*').eq('owner_id', ownerId).order('created_at');
  if (error) throw error;
  return (data ?? []).map(r => rowToCourt(r, owner ?? undefined));
}

export async function fetchCourt(id: string): Promise<Court | null> {
  if (!supabase) return MOCK_COURTS.find(c => c.id === id) ?? null;
  const { data, error } = await supabase.from('courts').select('*, owners(*)').eq('id', id).maybeSingle();
  if (error) {
    if (error.code === '22P02') return null; // id con formato inválido
    throw error;
  }
  return data ? rowToCourt(data, data.owners ? rowToOwner(data.owners) : undefined) : null;
}

/** Horas de inicio ya ocupadas ("HH:00") de una cancha en una fecha. */
export async function fetchTakenHours(courtId: string, date: string): Promise<string[]> {
  if (!supabase) {
    const mock = getTimeSlots(courtId, date).filter(s => !s.available).map(s => s.time);
    const extra = demoBookings
      .filter(b => b.courtId === courtId && b.date === date && b.status !== 'cancelled')
      .flatMap(b => Array.from({ length: b.hours }, (_, i) => pad(hourOf(b.startTime) + i)));
    return [...mock, ...extra];
  }
  const { data, error } = await supabase.rpc('booked_slots', { p_court_id: courtId, p_date: date });
  if (error) throw error;
  return (data ?? []).flatMap((r: any) => Array.from({ length: r.hours }, (_, i) => pad(hourOf(r.start_time) + i)));
}

export interface GuestBookingInput {
  court: Court;
  date: string;
  startTime: string;
  hours: number;
  guestName: string;
  guestPhone: string;
}

export async function createGuestBooking(input: GuestBookingInput): Promise<{ id: string; code: string; totalPrice: number }> {
  const { court, date, startTime, hours, guestName, guestPhone } = input;
  if (!supabase) {
    const id = `b${Date.now()}`;
    const code = id.slice(-6).toUpperCase();
    demoBookings.unshift({
      id, courtId: court.id, courtName: court.name, courtImage: court.images[0], sport: court.sport,
      userId: `guest-${id}`, userName: guestName, userEmail: '', userPhone: guestPhone,
      date, startTime, endTime: pad(hourOf(startTime) + hours), hours,
      totalPrice: court.pricePerHour * hours, status: 'confirmed', paymentId: '',
      createdAt: new Date().toISOString(), qrCode: code,
    });
    return { id, code, totalPrice: court.pricePerHour * hours };
  }
  const { data, error } = await supabase.rpc('create_booking', {
    p_court_id: court.id, p_date: date, p_start_time: startTime, p_hours: hours,
    p_guest_name: guestName, p_guest_phone: guestPhone,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return { id: row.id, code: row.code, totalPrice: Number(row.total_price) };
}

/** Reservas de un dueño (en Supabase solo las ve el dueño con sesión iniciada). */
export async function fetchOwnerBookings(ownerId: string): Promise<Booking[]> {
  const courts = await fetchCourtsByOwner(ownerId);
  if (!supabase) {
    const ids = new Set(courts.map(c => c.id));
    return [...demoBookings.filter(b => ids.has(b.courtId)), ...MOCK_BOOKINGS];
  }
  const { data, error } = await supabase
    .from('bookings').select('*').eq('owner_id', ownerId)
    .order('date', { ascending: false }).order('start_time', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(r => rowToBooking(r, courts));
}

export async function setBookingStatus(id: string, status: Booking['status']) {
  if (!supabase) {
    const b = demoBookings.find(x => x.id === id);
    if (b) b.status = status;
    return;
  }
  const { error } = await supabase.from('bookings').update({ status }).eq('id', id);
  if (error) throw error;
}

export interface NewCourtInput {
  ownerId: string;
  name: string;
  sport: Court['sport'];
  address: string;
  city?: string;
  pricePerHour: number;
  description?: string;
  openTime?: string;
  closeTime?: string;
}

export async function createCourt(input: NewCourtInput): Promise<Court> {
  if (!supabase) {
    const court: Court = {
      id: `demo-${Date.now()}`, name: input.name, sport: input.sport, description: input.description ?? '',
      address: input.address, city: input.city ?? '', latitude: 0, longitude: 0, pricePerHour: input.pricePerHour,
      rating: 0, reviewCount: 0, images: [DEFAULT_IMAGES[input.sport]], amenities: [],
      openTime: input.openTime ?? '08:00', closeTime: input.closeTime ?? '23:00', ownerId: input.ownerId,
      ownerName: '', featured: false, available: true,
    };
    MOCK_COURTS.push(court);
    return court;
  }
  const { data, error } = await supabase.from('courts').insert({
    owner_id: input.ownerId, name: input.name, sport: input.sport, address: input.address, city: input.city ?? '',
    price_per_hour: input.pricePerHour, description: input.description ?? '',
    open_time: input.openTime ?? '08:00', close_time: input.closeTime ?? '23:00',
  }).select('*').single();
  if (error) throw error;
  return rowToCourt(data);
}

export async function setCourtAvailable(id: string, available: boolean) {
  if (!supabase) {
    const c = MOCK_COURTS.find(x => x.id === id);
    if (c) c.available = available;
    return;
  }
  const { error } = await supabase.from('courts').update({ available }).eq('id', id);
  if (error) throw error;
}

export function slugify(text: string) {
  return text
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}
