import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../../components/ui/ActionButton';
import { authApi } from '../../services/api';
import { signupStore } from '../../stores/signup-store';

const NATURES_CONSENTEMENT_OBLIGATOIRE = ['UTILISATEUR', 'CONDUCTEUR'];

export default function SignupLocation() {
  const router = useRouter();
  const [accepted, setAccepted] = useState(false);
  const [chargement, setChargement] = useState(false);

  const data = signupStore.getData();
  const consentementObligatoire = NATURES_CONSENTEMENT_OBLIGATOIRE.includes(data.nature ?? '');

  async function handleInscription(avecConsentement: boolean) {
    if (consentementObligatoire && !avecConsentement) {
      Alert.alert('Consentement requis', 'Vous devez accepter la collecte de votre position pour vous inscrire en tant que ' + (data.nature === 'CONDUCTEUR' ? 'conducteur' : 'utilisateur') + '.');
      return;
    }
    setChargement(true);
    const data2 = signupStore.getData();
    try {
      await authApi.register({
        nature: data2.nature ?? 'UTILISATEUR',
        nom: data2.nom ?? '',
        identifiant: data2.identifiant ?? '',
        motDePasse: data2.motDePasse ?? '',
        contact: data2.contact ?? '',
        langue: data2.langue ?? 'FR',
        consentementPosition: avecConsentement,
      });
      signupStore.reset();
      router.replace('/signup/success');
    } catch (err: unknown) {
      const e = err as { message?: string | string[] };
      const detail = Array.isArray(e?.message)
        ? e.message.join('\n')
        : (e?.message ?? 'Une erreur est survenue. Vérifiez vos informations.');
      Alert.alert('Inscription impossible', detail);
    } finally {
      setChargement(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View>
          <View style={styles.stepHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Revenir aux informations"
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Ionicons name="chevron-back" size={24} color="#1E3A5F" />
            </Pressable>
            <Text style={styles.stepText}>Étape 3 sur 3</Text>
          </View>
          <View style={styles.progress}>
            <View style={[styles.progressSegment, styles.progressActive]} />
            <View style={[styles.progressSegment, styles.progressActive]} />
            <View style={[styles.progressSegment, styles.progressActive]} />
          </View>
        </View>

        <View style={styles.main}>
          <View style={styles.locationBadge}>
            <Ionicons name="location-sharp" size={24} color="#D96B27" />
          </View>
          <Text style={styles.title}>Votre position</Text>
          <Text style={styles.description}>
            Elle sert à la navigation, aux alertes et au signalement.{'\n'}Vous pouvez la retirer à tout moment.
          </Text>
          <Text style={styles.law}>Loi n° 2024/017</Text>
        </View>

        <View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: accepted }}
            onPress={() => setAccepted(!accepted)}
            style={styles.consentCard}
          >
            <View style={[styles.checkbox, accepted && styles.checkboxChecked]}>
              {accepted && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
            </View>
            <Text style={styles.consentText}>J'accepte la collecte de ma position</Text>
          </Pressable>

          <ActionButton
            label={chargement ? 'Création…' : 'Créer mon compte'}
            onPress={() => handleInscription(accepted)}
          />

          {!consentementObligatoire && (
            <Pressable
              accessibilityRole="button"
              onPress={() => handleInscription(false)}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>Continuer sans position</Text>
            </Pressable>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F5' },
  content: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  stepHeader: { flexDirection: 'row', alignItems: 'center' },
  backButton: { width: 28, height: 32, justifyContent: 'center', marginRight: 4 },
  stepText: { color: '#78716C', fontSize: 12 },
  progress: { flexDirection: 'row', gap: 6, marginTop: 12 },
  progressSegment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#E5DED4' },
  progressActive: { backgroundColor: '#E96B24' },
  main: { alignItems: 'center', paddingHorizontal: 20 },
  locationBadge: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: '#FCE8DA',
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: '#272421', fontSize: 20, marginTop: 16 },
  description: { color: '#78716C', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 10 },
  law: { color: '#78716C', fontSize: 10, marginTop: 20 },
  consentCard: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, borderWidth: 1, borderColor: '#E5DED4',
    borderRadius: 12, backgroundColor: '#FFFFFF', marginBottom: 20,
  },
  checkbox: {
    width: 20, height: 20, borderWidth: 1, borderColor: '#1E3A5F',
    borderRadius: 5, alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: '#1E3A5F' },
  consentText: { flex: 1, color: '#272421', fontSize: 12, fontWeight: '600' },
  secondaryButton: {
    minHeight: 48, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#1E3A5F', borderRadius: 12, marginTop: 10,
  },
  secondaryText: { color: '#1E3A5F', fontSize: 13, fontWeight: '700' },
});
