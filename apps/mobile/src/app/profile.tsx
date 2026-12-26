import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../components/ui/ActionButton';
import { authApi, clearTokens, CompteApi, estConnecte, NatureCompte, profilApi } from '../services/api';
import { couleurs, rayon } from '../theme';
import { messageErreur } from '../utils/erreurs';
import { formaterTelephone } from '../utils/identifiant';

const NATURES: Record<NatureCompte, string> = {
  UTILISATEUR: 'Utilisateur',
  CONDUCTEUR: 'Conducteur',
  INSTITUTION: 'Institution',
  ENTREPRISE: 'Entreprise',
  ADMINISTRATEUR: 'Administrateur',
};

const STATUTS: Record<string, string> = {
  ACTIF: 'Actif',
  EN_ATTENTE_DROITS: 'En attente de validation',
  BLOQUE: 'Bloqué',
  BLOQUE_TEMPORAIREMENT: 'Verrouillé',
};

function initialesDe(nom: string): string {
  const lettres = nom
    .trim()
    .split(/\s+/)
    .map((mot) => mot[0] ?? '')
    .slice(0, 2)
    .join('');
  return lettres.toUpperCase() || '?';
}

function afficherContact(contact: string | null): string {
  if (!contact) return '—';
  return contact.startsWith('+237') ? `+237 ${formaterTelephone(contact.slice(4))}` : contact;
}

export default function Profile() {
  const router = useRouter();
  const [profil, setProfil] = useState<CompteApi | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [deconnexionVisible, setDeconnexionVisible] = useState(false);
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);

  const charger = useCallback(() => {
    profilApi
      .lire()
      .then((donnees) => {
        setProfil(donnees);
        setErreur('');
      })
      .catch((e: unknown) => setErreur(messageErreur(e, 'Impossible de charger votre profil.')))
      .finally(() => setChargement(false));
  }, []);

  // Recharge à chaque retour sur l'écran (par exemple après « Modifier mon profil »).
  useFocusEffect(
    useCallback(() => {
      if (!estConnecte()) {
        router.replace('/login');
        return;
      }
      charger();
    }, [charger, router]),
  );

  function reessayer() {
    setChargement(true);
    setErreur('');
    charger();
  }

  async function seDeconnecter() {
    setDeconnexionEnCours(true);
    try {
      await authApi.logout();
    } catch {
      // On déconnecte localement quoi qu'il arrive.
    }
    await clearTokens();
    setDeconnexionVisible(false);
    router.replace('/login');
  }

  if (chargement && !profil) {
    return (
      <SafeAreaView style={[styles.screen, styles.centre]}>
        <ActivityIndicator size="large" color={couleurs.bleu} />
      </SafeAreaView>
    );
  }

  const lignes = profil
    ? [
        { label: 'Identifiant', value: profil.identifiant.startsWith('+237') ? afficherContact(profil.identifiant) : profil.identifiant },
        { label: 'Contact', value: afficherContact(profil.contact) },
        { label: 'Langue', value: profil.langue === 'EN' ? 'English' : 'Français' },
      ]
    : [];
  const statut = profil ? (STATUTS[profil.statut] ?? profil.statut) : '';
  const actif = profil?.statut === 'ACTIF';

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Revenir à l’accueil"
            hitSlop={8}
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={24} color={couleurs.bleu} />
          </Pressable>
          <Text style={styles.title}>Mon profil</Text>
        </View>

        {erreur !== '' && (
          <View style={styles.erreurBox}>
            <Text style={styles.erreurTexte}>{erreur}</Text>
            <Pressable accessibilityRole="button" onPress={reessayer}>
              <Text style={styles.erreurLien}>Réessayer</Text>
            </Pressable>
          </View>
        )}

        {profil && (
          <>
            <View style={styles.identity}>
              <View style={styles.avatar}>
                <Text style={styles.initials}>{initialesDe(profil.nom)}</Text>
              </View>
              <Text style={styles.name}>{profil.nom}</Text>
              <View style={styles.badges}>
                <Text style={styles.roleBadge}>{NATURES[profil.nature] ?? profil.nature}</Text>
                <Text style={[styles.statusBadge, !actif && styles.statusBadgeAttente]}>{statut}</Text>
              </View>
            </View>

            <View style={styles.detailsCard}>
              {lignes.map((ligne, index) => (
                <View key={ligne.label} style={[styles.detailRow, index < lignes.length - 1 && styles.rowDivider]}>
                  <Text style={styles.detailLabel}>{ligne.label}</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {ligne.value}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.actions}>
              <ActionButton label="Modifier mon profil" onPress={() => router.push('/edit-profile')} />
              <ActionButton label="Changer le mot de passe" variant="secondary" onPress={() => router.push('/change-password')} />
            </View>
          </>
        )}

        <Pressable accessibilityRole="button" style={styles.logoutButton} onPress={() => setDeconnexionVisible(true)}>
          <Ionicons name="log-out-outline" size={18} color={couleurs.erreur} />
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={deconnexionVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deconnexionEnCours) setDeconnexionVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Se déconnecter ?</Text>
            <Text style={styles.modalMessage}>Vous devrez vous reconnecter pour utiliser l’application.</Text>
            <Pressable
              accessibilityRole="button"
              disabled={deconnexionEnCours}
              style={[styles.confirmLogout, deconnexionEnCours && styles.inactif]}
              onPress={seDeconnecter}
            >
              {deconnexionEnCours ? (
                <ActivityIndicator color={couleurs.surface} />
              ) : (
                <Text style={styles.confirmLogoutText}>Se déconnecter</Text>
              )}
            </Pressable>
            <ActionButton
              label="Annuler"
              variant="secondary"
              disabled={deconnexionEnCours}
              onPress={() => setDeconnexionVisible(false)}
              style={styles.cancelLogout}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: couleurs.fond },
  centre: { alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center' },
  backButton: { width: 32, height: 36, justifyContent: 'center', marginRight: 6 },
  title: { color: couleurs.texte, fontSize: 20, fontWeight: '700' },
  erreurBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: rayon,
    backgroundColor: couleurs.erreurClair,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  erreurTexte: { flex: 1, color: couleurs.erreur, fontSize: 13 },
  erreurLien: { color: couleurs.erreur, fontSize: 13, fontWeight: '700' },
  identity: { alignItems: 'center', marginTop: 24, marginBottom: 20 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: couleurs.bleu,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { color: couleurs.surface, fontSize: 22, fontWeight: '700' },
  name: { color: couleurs.texte, fontSize: 18, fontWeight: '700', marginTop: 12 },
  badges: { flexDirection: 'row', gap: 8, marginTop: 8 },
  roleBadge: {
    color: couleurs.bleu,
    backgroundColor: couleurs.bleuClair,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  statusBadge: {
    color: couleurs.succes,
    backgroundColor: couleurs.succesClair,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  statusBadgeAttente: { color: couleurs.ocre, backgroundColor: couleurs.ocreClair },
  detailsCard: {
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: couleurs.bordureDouce,
    borderRadius: rayon,
    backgroundColor: couleurs.surface,
  },
  detailRow: { minHeight: 52, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: couleurs.bordureDouce },
  detailLabel: { color: couleurs.texteSecondaire, fontSize: 14 },
  detailValue: { flexShrink: 1, color: couleurs.texte, fontSize: 14, fontWeight: '600' },
  actions: { gap: 10, marginTop: 20 },
  logoutButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 20 },
  logoutText: { color: couleurs.erreur, fontSize: 15, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  modalCard: { width: '100%', maxWidth: 340, padding: 20, borderRadius: rayon, backgroundColor: couleurs.surface },
  modalTitle: { color: couleurs.texte, fontSize: 17, textAlign: 'center', fontWeight: '700' },
  modalMessage: {
    color: couleurs.texteSecondaire,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 18,
  },
  confirmLogout: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rayon,
    backgroundColor: couleurs.erreur,
  },
  confirmLogoutText: { color: couleurs.surface, fontSize: 15, fontWeight: '700' },
  cancelLogout: { marginTop: 10 },
  inactif: { opacity: 0.6 },
});
