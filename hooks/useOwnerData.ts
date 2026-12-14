import type { Booking } from '../data/courts';
import { useQuery } from '@tanstack/react-query';
import { useApp } from '../context/AppContext';
import { fetchCourtsByOwner, fetchOwnerBookings, fetchOwnerById } from '../lib/api';

/** Datos del dueño con sesión iniciada (o del dueño demo "owner1" en modo demo). */
export function useOwnerData() {
  const { user, isLive } = useApp();
  const ownerId = user?.mode === 'owner' ? user.id : isLive ? undefined : 'owner1';

  const owner = useQuery({ queryKey: ['ownerById', ownerId], queryFn: () => fetchOwnerById(ownerId!), enabled: !!ownerId });
  const courts = useQuery({ queryKey: ['courts', ownerId], queryFn: () => fetchCourtsByOwner(ownerId!), enabled: !!ownerId });
  const bookings = useQuery({
    queryKey: ['ownerBookings', ownerId],
    queryFn: () => fetchOwnerBookings(ownerId!),
    enabled: !!ownerId,
    refetchInterval: isLive ? 30000 : false, // nuevas reservas cada 30 s
  });

  return {
    ownerId,
    isLive,
    owner: owner.data ?? null,
    courts: courts.data ?? [],
    bookings: bookings.data ?? [],
    loading: owner.isLoading || courts.isLoading || bookings.isLoading,
    refetch: () => { owner.refetch(); courts.refetch(); bookings.refetch(); },
  };
}

export function localDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}


const DAY_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const active = (b: Booking) => b.status !== 'cancelled';
const sum = (bs: Booking[]) => bs.reduce((s, b) => s + b.totalPrice, 0);

/** Ingresos de los últimos 7 días (incluye hoy), con etiqueta del día. */
export function lastSevenDays(bookings: Booking[]) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = localDateKey(d);
    return { day: DAY_LABELS[d.getDay()], amount: sum(bookings.filter(b => active(b) && b.date === key)) };
  });
}

/** Totales y gráficos por período para la pantalla de Finanzas. */
export function incomeByPeriod(bookings: Booking[]) {
  const today = localDateKey();
  const valid = bookings.filter(active);
  const todays = valid.filter(b => b.date === today);
  const week = lastSevenDays(valid);
  const weekKeys = new Set(Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return localDateKey(d); }));
  const weekBookings = valid.filter(b => weekKeys.has(b.date));
  const monthPrefix = today.slice(0, 7);
  const monthBookings = valid.filter(b => b.date.startsWith(monthPrefix));
  return {
    Día: {
      total: sum(todays),
      bookings: todays.length,
      chart: Array.from({ length: 7 }, (_, i) => sum(todays.filter(b => { const h = parseInt(b.startTime, 10); return h >= 8 + i * 2 && h < 10 + i * 2; }))),
    },
    Semana: { total: sum(weekBookings), bookings: weekBookings.length, chart: week.map(w => w.amount) },
    Mes: {
      total: sum(monthBookings),
      bookings: monthBookings.length,
      chart: Array.from({ length: 5 }, (_, i) => sum(monthBookings.filter(b => { const d = parseInt(b.date.slice(8), 10); return d > i * 7 && d <= (i + 1) * 7 + (i === 4 ? 3 : 0); }))),
    },
  };
}
