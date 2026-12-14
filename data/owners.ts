import { MOCK_COURTS } from './courts';

export interface Owner {
  id: string;
  slug: string;
  businessName: string;
  ownerName: string;
  city: string;
  whatsapp?: string;
}

// Datos de demostración. Cada dueño tiene un "slug" que forma su enlace público:
// https://<dominio>/c/<slug>
export const MOCK_OWNERS: Owner[] = [
  { id: 'owner1', slug: 'complejo-mendez', businessName: 'Complejo Méndez', ownerName: 'Carlos Mendez', city: 'Buenos Aires', whatsapp: '5491112345678' },
  { id: 'owner2', slug: 'garcia-sports', businessName: 'García Sports', ownerName: 'Ana García', city: 'Buenos Aires' },
  { id: 'owner3', slug: 'silva-padel', businessName: 'Silva Pádel Club', ownerName: 'Roberto Silva', city: 'Buenos Aires' },
  { id: 'owner4', slug: 'torres-futbol', businessName: 'Torres Fútbol', ownerName: 'Miguel Torres', city: 'Buenos Aires' },
  { id: 'owner5', slug: 'perez-canchas', businessName: 'Canchas Pérez', ownerName: 'Laura Pérez', city: 'Buenos Aires' },
  { id: 'owner6', slug: 'lopez-arena', businessName: 'López Arena', ownerName: 'Sandra López', city: 'Buenos Aires' },
];

export function getOwnerBySlug(slug: string | undefined) {
  if (!slug) return undefined;
  return MOCK_OWNERS.find(o => o.slug === slug.toLowerCase());
}

export function getOwnerById(id: string | undefined) {
  return MOCK_OWNERS.find(o => o.id === id);
}

export function getCourtsByOwner(ownerId: string) {
  return MOCK_COURTS.filter(c => c.ownerId === ownerId);
}
