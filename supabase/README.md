# Conectar CanchaGo a Supabase (plan gratis)

Sin estas variables la app funciona en **modo demo** (datos de prueba en memoria).
Con Supabase, las reservas que hace un jugador desde el enlace del dueño quedan
guardadas y aparecen en el panel, el calendario y las finanzas del dueño.

## Pasos (unos 10 minutos)

1. Entrá a https://supabase.com, creá una cuenta y un proyecto nuevo (plan Free).
   Elegí la región más cercana a tus clientes (por ejemplo São Paulo).
2. En el proyecto: **SQL Editor > New query**, pegá todo `supabase/schema.sql` y tocá **Run**.
3. En **Project Settings > API Keys** copiá la *Project URL* y la *Publishable key*.
4. En la carpeta del proyecto, copiá `.env.example` como `.env` y pegá esos dos valores.
5. Reiniciá el servidor: `npx expo start --web --clear`.
6. (Opcional, para probar rápido) En **Authentication > Sign In / Providers > Email**
   podés desactivar "Confirm email" para que el dueño entre apenas se registra.

## Qué queda en la base

- `owners`: un registro por dueño, con su `slug` (el enlace `/c/<slug>`).
- `courts`: las canchas de cada dueño. Cualquiera puede verlas; solo el dueño las edita.
- `bookings`: reservas de invitados (nombre + WhatsApp). **Solo el dueño las puede leer.**
  Los jugadores reservan con la función `create_booking`, que calcula el precio en el
  servidor y rechaza horarios superpuestos o fuera del horario de la cancha.

La *Publishable key* puede ir en la app: las reglas de seguridad (RLS) de `schema.sql`
son las que protegen los datos. Nunca pongas la *Secret key* en la app.
