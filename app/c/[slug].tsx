import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, StatusBar, Linking } from 'react-native';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { MapPin, Share2, MessageCircle, Smartphone } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { CourtCard } from '../../components/cards/CourtCard';
import { useQuery } from '@tanstack/react-query';
import { fetchOwnerBySlug, fetchCourtsByOwner } from '../../lib/api';
import { ownerLink, shareLink } from '../../lib/share';

// Página pública de reservas de un dueño: /c/<slug>
// Muestra solo sus canchas y permite reservar sin cuenta ni descarga.
export default function OwnerBookingPage() {
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [toast, setToast] = useState<string | null>(null);
  const { data: owner, isLoading } = useQuery({ queryKey: ['owner', slug], queryFn: () => fetchOwnerBySlug(slug!), enabled: !!slug });
  const { data: allCourts = [] } = useQuery({
    queryKey: ['courts', owner?.id],
    queryFn: () => fetchCourtsByOwner(owner!.id),
    enabled: !!owner,
  });

  if (isLoading) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Cargando…</Text>
      </View>
    );
  }

  if (!owner) {
    return (
      <View style={styles.notFound}>
        <Stack.Screen options={{ title: 'Complejo no encontrado · CanchaGo' }} />
        <Text style={styles.notFoundTitle}>No encontramos este complejo</Text>
        <Text style={styles.notFoundText}>Revisá el enlace que te compartieron.</Text>
      </View>
    );
  }

  const courts = allCourts.filter(c => c.available);

  const onShare = async () => {
    const res = await shareLink(ownerLink(owner.slug), owner.businessName, `Reservá tu cancha en ${owner.businessName}:`);
    if (res === 'copied') setToast('Enlace copiado');
    else if (res === 'failed') setToast('No se pudo compartir');
    if (res !== 'shared') setTimeout(() => setToast(null), 2000);
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: `${owner.businessName} · Reservas` }} />
      <StatusBar barStyle="light-content" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <LinearGradient colors={['#0F172A', '#1E3A5F']} style={styles.header} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <SafeAreaView>
            <View style={styles.headerTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{owner.businessName[0]}</Text>
              </View>
              <TouchableOpacity style={styles.shareBtn} onPress={onShare} accessibilityLabel="Compartir enlace">
                <Share2 size={20} color={Colors.white} />
              </TouchableOpacity>
            </View>
            <Text style={styles.title}>{owner.businessName}</Text>
            <View style={styles.metaRow}>
              <MapPin size={14} color={Colors.primary} />
              <Text style={styles.metaText}>{owner.city} · {courts.length} {courts.length === 1 ? 'cancha' : 'canchas'}</Text>
            </View>
            <View style={styles.pill}>
              <Smartphone size={14} color={Colors.primary} />
              <Text style={styles.pillText}>Reservá desde el navegador, sin descargar nada</Text>
            </View>
          </SafeAreaView>
        </LinearGradient>

        <View style={styles.body}>
          <Text style={styles.sectionTitle}>Elegí tu cancha</Text>
          {courts.length === 0 && (
            <Text style={styles.empty}>Este complejo todavía no publicó canchas disponibles.</Text>
          )}
          {courts.map(court => (
            <CourtCard
              key={court.id}
              court={court}
              onPress={() => router.push({ pathname: '/court/[id]', params: { id: court.id } })}
            />
          ))}

          {owner.whatsapp && (
            <TouchableOpacity
              style={styles.whatsapp}
              activeOpacity={0.85}
              onPress={() => Linking.openURL(`https://wa.me/${owner.whatsapp}`)}
            >
              <MessageCircle size={18} color={Colors.primaryDark} />
              <Text style={styles.whatsappText}>¿Dudas? Escribile al complejo por WhatsApp</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.footer}>Reservas con CanchaGo</Text>
        </View>
      </ScrollView>

      {toast && (
        <View style={styles.toast} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingBottom: 40 },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 16 },
  avatar: { width: 56, height: 56, borderRadius: 16, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: Colors.white, fontSize: 26, fontFamily: 'Inter_700Bold' },
  shareBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  title: { color: Colors.white, fontSize: 28, fontFamily: 'Inter_700Bold' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  metaText: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontFamily: 'Inter_400Regular' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 14, backgroundColor: 'rgba(16,185,129,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  pillText: { color: Colors.white, fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  body: { padding: 20, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_700Bold', color: Colors.textPrimary },
  empty: { color: Colors.textSecondary, fontFamily: 'Inter_400Regular' },
  whatsapp: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: Colors.primaryLight, padding: 14, borderRadius: 14, marginTop: 6 },
  whatsappText: { color: Colors.primaryDark, fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  footer: { textAlign: 'center', color: Colors.textMuted, fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 12 },
  toast: { position: 'absolute', bottom: 40, alignSelf: 'center', backgroundColor: Colors.black, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, zIndex: 100 },
  toastText: { color: Colors.white, fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: Colors.background },
  notFoundTitle: { fontSize: 20, fontFamily: 'Inter_700Bold', color: Colors.textPrimary, marginBottom: 8 },
  notFoundText: { color: Colors.textSecondary, fontFamily: 'Inter_400Regular' },
});
