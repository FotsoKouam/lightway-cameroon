import { Modal, Pressable, ScrollView, StyleSheet, Text, View, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, useEffect } from 'react';
import { authApi, clearTokens, getAccessToken, profilApi } from '../services/api';

interface ProfilData {
  nom: string;
  contact: string;
  identifiant: string;
  langue: string;
  nature: string;
  statut: string;
}

export default function Profile() {
  const router = useRouter();
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [profil, setProfil] = useState<ProfilData | null>(null);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      Alert.alert('Session expirée', 'Veuillez vous reconnecter.', [
        { text: 'OK', onPress: () => router.replace('/login') },
      ]);
      setChargement(false);
      return;
    }

    profilApi
      .lire()
      .then((data) =>
        setProfil({
          nom: data.nom,
          contact: data.contact ?? '',
          identifiant: data.identifiant,
          langue: data.langue === 'EN' ? 'English' : 'Français',
          nature: data.nature,
          statut: data.statut,
        }),
      )
      .catch((err: unknown) => {
        const e = err as { status?: number; message?: string; code?: string };
        const detail = e?.message ?? e?.code ?? JSON.stringify(err);
        Alert.alert('Erreur ' + (e?.status ?? ''), detail);
      })
      .finally(() => setChargement(false));
  }, []);

  async function handleLogout() {
    setLogoutVisible(false);
    try {
      await authApi.logout();
    } catch {
      // On déconnecte quoi qu'il arrive
    }
    clearTokens();
    router.replace('/login');
  }

  if (chargement) {
    return (
      <SafeAreaView style={styles.screen}>
        <ActivityIndicator size="large" color="#1E3A5F" style={{ flex: 1 }} />
      </SafeAreaView>
    );
  }

  const initiales = profil
    ? profil.nom.split(' ').map((m) => m[0]).slice(0, 2).join('').toUpperCase()
    : '??';

  const profileRows = profil
    ? [
        { label: 'Téléphone', value: profil.contact || '—' },
        { label: 'Identifiant', value: profil.identifiant },
        { label: 'Langue', value: profil.langue },
      ]
    : [];

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Revenir à l'accueil"
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={24} color="#1E3A5F" />
          </Pressable>
          <Text style={styles.title}>Mon profil</Text>
        </View>

        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Text style={styles.initials}>{initiales}</Text>
          </View>
          <Text style={styles.name}>{profil?.nom ?? ''}</Text>
          <View style={styles.badges}>
            <Text style={styles.roleBadge}>{profil?.nature ?? ''}</Text>
            <Text style={styles.statusBadge}>{profil?.statut ?? ''}</Text>
          </View>
        </View>

        <View style={styles.detailsCard}>
          {profileRows.map((row, index) => (
            <View key={row.label} style={[styles.detailRow, index < profileRows.length - 1 && styles.rowDivider]}>
              <Text style={styles.detailLabel}>{row.label}</Text>
              <Text style={styles.detailValue}>{row.value}</Text>
            </View>
          ))}
        </View>

        <Pressable style={styles.primaryButton} onPress={() => router.push('/edit-profile')}>
          <Text style={styles.primaryButtonText}>Modifier mon profil</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => router.push('/change-password')}>
          <Text style={styles.secondaryButtonText}>Changer le mot de passe</Text>
        </Pressable>

        <Pressable style={styles.logoutButton} onPress={() => setLogoutVisible(true)}>
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </Pressable>
      </ScrollView>

      <Modal visible={logoutVisible} transparent animationType="fade" onRequestClose={() => setLogoutVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Se déconnecter ?</Text>
            <Text style={styles.modalMessage}>Vous devrez vous reconnecter pour utiliser l'application.</Text>
            <Pressable style={styles.confirmLogout} onPress={handleLogout}>
              <Text style={styles.confirmLogoutText}>Se déconnecter</Text>
            </Pressable>
            <Pressable style={styles.cancelLogout} onPress={() => setLogoutVisible(false)}>
              <Text style={styles.cancelLogoutText}>Annuler</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F5' },
  content: { flexGrow: 1, padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center' },
  backButton: { width: 32, height: 36, justifyContent: 'center', marginRight: 6 },
  title: { color: '#272421', fontSize: 18, marginTop: 8 },
  identity: { alignItems: 'center', marginTop: 20, marginBottom: 18 },
  avatar: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: '#1E3A5F',
    alignItems: 'center', justifyContent: 'center',
  },
  initials: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  name: { color: '#272421', fontSize: 14, fontWeight: '700', marginTop: 8 },
  badges: { flexDirection: 'row', gap: 8, marginTop: 8 },
  roleBadge: {
    color: '#1E3A5F', backgroundColor: '#EAF0F8', fontSize: 10,
    paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10,
  },
  statusBadge: {
    color: '#16805D', backgroundColor: '#DDF4EA', fontSize: 10,
    paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10,
  },
  detailsCard: {
    paddingHorizontal: 12, borderWidth: 1, borderColor: '#E5DED4',
    borderRadius: 12, backgroundColor: '#FFFFFF',
  },
  detailRow: { minHeight: 38, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#F0ECE6' },
  detailLabel: { color: '#78716C', fontSize: 11 },
  detailValue: { color: '#272421', fontSize: 11, fontWeight: '600' },
  primaryButton: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#1E3A5F', borderRadius: 10, marginTop: 18,
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  secondaryButton: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#1E3A5F', borderRadius: 10, marginTop: 8,
  },
  secondaryButtonText: { color: '#1E3A5F', fontSize: 12, fontWeight: '700' },
  logoutButton: { alignItems: 'center', paddingVertical: 18 },
  logoutText: { color: '#D62828', fontSize: 12, fontWeight: '700' },
  modalOverlay: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    padding: 20, backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  modalCard: { width: '100%', maxWidth: 320, padding: 14, borderRadius: 12, backgroundColor: '#FFFFFF' },
  modalTitle: { color: '#272421', fontSize: 15, textAlign: 'center', fontWeight: '600' },
  modalMessage: { color: '#78716C', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 8, marginBottom: 14 },
  confirmLogout: {
    minHeight: 40, alignItems: 'center', justifyContent: 'center',
    borderRadius: 8, backgroundColor: '#D62828',
  },
  confirmLogoutText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  cancelLogout: {
    minHeight: 40, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#1E3A5F', borderRadius: 8, marginTop: 8,
  },
  cancelLogoutText: { color: '#1E3A5F', fontSize: 12, fontWeight: '700' },
});
