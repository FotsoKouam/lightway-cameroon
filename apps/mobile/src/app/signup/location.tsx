import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../../components/ui/ActionButton';
import Screen from '../../components/ui/Screen';
import StepHeader from '../../components/ui/StepHeader';
import { creerCompte, etapePourChamp } from '../../services/inscription';
import { signupStore } from '../../stores/signup-store';
import { couleurs, rayon } from '../../theme';
import { erreursParChamp, estErreurApi, messageErreur } from '../../utils/erreurs';

const USAGES: { icon: keyof typeof Ionicons.glyphMap; texte: string }[] = [
  { icon: 'navigate-outline', texte: 'Vous guider et calculer vos itinéraires' },
  { icon: 'warning-outline', texte: 'Vous alerter à l’approche d’une zone dangereuse' },
  { icon: 'megaphone-outline', texte: 'Localiser les incidents que vous signalez' },
];

export default function SignupLocation() {
  const router = useRouter();
  const [accepted, setAccepted] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [refusSignale, setRefusSignale] = useState(false);

  const conducteur = signupStore.get('nature') === 'CONDUCTEUR';

  async function handleInscription() {
    if (!accepted) {
      setRefusSignale(true);
      return;
    }
    setChargement(true);
    try {
      const { connecte } = await creerCompte(true);
      signupStore.reset();
      router.replace({ pathname: '/signup/success', params: { connecte: connecte ? '1' : '0' } });
    } catch (erreur) {
      const champInfo = Object.keys(erreursParChamp(erreur)).some((champ) => etapePourChamp(champ) === '/signup/info');
      const conflit = estErreurApi(erreur) && erreur.status === 409;
      Alert.alert(
        'Inscription impossible',
        conflit ? 'Ce numéro ou cet e-mail est déjà utilisé. Connectez-vous ou utilisez-en un autre.' : messageErreur(erreur),
        conflit || champInfo
          ? [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Corriger', onPress: () => router.navigate('/signup/info') },
            ]
          : undefined,
      );
    } finally {
      setChargement(false);
    }
  }

  return (
    <Screen footer={<ActionButton label="Créer mon compte" loading={chargement} onPress={handleInscription} />}>
      <StepHeader step={3} total={3} title="Votre position" />

      <View style={styles.main}>
        <View style={styles.locationBadge}>
          <Ionicons name="location-sharp" size={30} color={couleurs.ocre} />
        </View>
        <Text style={styles.description}>
          LightWay utilise votre position pour :
        </Text>
        <View style={styles.usages}>
          {USAGES.map((usage) => (
            <View key={usage.texte} style={styles.usage}>
              <Ionicons name={usage.icon} size={18} color={couleurs.bleu} />
              <Text style={styles.usageText}>{usage.texte}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.law}>
          Conformément à la loi n° 2024/017 sur la protection des données personnelles, vous pouvez retirer ce
          consentement à tout moment depuis votre profil.
        </Text>
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: accepted }}
        onPress={() => {
          setAccepted(!accepted);
          setRefusSignale(false);
        }}
        style={[styles.consentCard, accepted && styles.consentCardChecked, refusSignale && styles.consentCardError]}
      >
        <View style={[styles.checkbox, accepted && styles.checkboxChecked]}>
          {accepted && <Ionicons name="checkmark" size={16} color={couleurs.surface} />}
        </View>
        <Text style={styles.consentText}>J’accepte la collecte de ma position</Text>
      </Pressable>
      {refusSignale && (
        <Text style={styles.errorText}>
          Ce consentement est nécessaire pour un compte {conducteur ? 'conducteur' : 'utilisateur'} : l’application
          ne peut pas fonctionner sans votre position.
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  main: { alignItems: 'center', marginTop: 28 },
  locationBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: couleurs.ocreClair,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: { color: couleurs.texte, fontSize: 15, fontWeight: '600', marginTop: 20, alignSelf: 'flex-start' },
  usages: { alignSelf: 'stretch', gap: 12, marginTop: 12 },
  usage: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  usageText: { flex: 1, color: couleurs.texte, fontSize: 14, lineHeight: 20 },
  law: { color: couleurs.texteSecondaire, fontSize: 12, lineHeight: 18, marginTop: 20 },
  consentCard: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: couleurs.bordureDouce,
    borderRadius: rayon,
    backgroundColor: couleurs.surface,
    marginTop: 28,
  },
  consentCardChecked: { borderColor: couleurs.bleu, backgroundColor: couleurs.bleuClair },
  consentCardError: { borderColor: couleurs.erreur },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderColor: couleurs.bleu,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: couleurs.bleu },
  consentText: { flex: 1, color: couleurs.texte, fontSize: 14, fontWeight: '600' },
  errorText: { color: couleurs.erreur, fontSize: 12, lineHeight: 17, marginTop: 8 },
});
