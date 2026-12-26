import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../components/ui/ActionButton';
import Input from '../components/ui/Input';
import Screen from '../components/ui/Screen';
import { authApi } from '../services/api';
import { couleurs, rayon } from '../theme';
import { erreursParChamp, messageErreur } from '../utils/erreurs';

const LONGUEUR_MIN_MOT_DE_PASSE = 8;

export default function ForgotPassword() {
  const router = useRouter();
  const params = useLocalSearchParams<{ identifiant?: string }>();

  const [etape, setEtape] = useState<'demande' | 'code'>('demande');
  const [identifiant, setIdentifiant] = useState(params.identifiant ?? '');
  const [code, setCode] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [chargement, setChargement] = useState(false);

  async function demanderCode() {
    if (!identifiant.trim()) {
      setErreurs({ identifiant: 'Saisissez votre téléphone ou votre e-mail.' });
      return;
    }
    setErreurs({});
    setChargement(true);
    try {
      await authApi.demanderCode(identifiant.trim());
      setEtape('code');
    } catch (err) {
      Alert.alert('Envoi impossible', messageErreur(err));
    } finally {
      setChargement(false);
    }
  }

  async function reinitialiser() {
    const probleme: Record<string, string> = {};
    if (!/^\d{6}$/.test(code)) probleme.code = 'Le code contient 6 chiffres.';
    if (motDePasse.length < LONGUEUR_MIN_MOT_DE_PASSE) probleme.nouveauMotDePasse = `${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`;
    if (confirmation !== motDePasse) probleme.confirmation = 'Les mots de passe ne correspondent pas.';
    setErreurs(probleme);
    if (Object.keys(probleme).length > 0) {
      return;
    }
    setChargement(true);
    try {
      await authApi.reinitialiser(identifiant.trim(), code, motDePasse);
      Alert.alert('Mot de passe modifié', 'Vous pouvez vous connecter avec votre nouveau mot de passe.', [
        { text: 'Se connecter', onPress: () => router.replace('/login') },
      ]);
    } catch (err) {
      const parChamp = erreursParChamp(err);
      if (Object.keys(parChamp).length > 0) {
        setErreurs(parChamp);
      } else {
        setErreurs({ code: messageErreur(err, 'Code invalide ou expiré.') });
      }
    } finally {
      setChargement(false);
    }
  }

  return (
    <Screen
      footer={
        etape === 'demande' ? (
          <ActionButton label="Recevoir un code" loading={chargement} onPress={demanderCode} />
        ) : (
          <>
            <ActionButton label="Changer le mot de passe" loading={chargement} onPress={reinitialiser} />
            <ActionButton label="Renvoyer un code" variant="ghost" disabled={chargement} onPress={demanderCode} />
          </>
        )
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Revenir"
        onPress={() => (etape === 'code' ? setEtape('demande') : router.back())}
        hitSlop={10}
        style={styles.back}
      >
        <Ionicons name="chevron-back" size={24} color={couleurs.bleu} />
      </Pressable>

      <View style={styles.badge}>
        <Ionicons name={etape === 'demande' ? 'key-outline' : 'chatbubble-ellipses-outline'} size={28} color={couleurs.bleu} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {etape === 'demande' ? 'Mot de passe oublié' : 'Saisissez le code'}
      </Text>
      <Text style={styles.subtitle}>
        {etape === 'demande'
          ? 'Indiquez le téléphone ou l’e-mail de votre compte : nous vous enverrons un code à 6 chiffres.'
          : `Si un compte correspond à « ${identifiant.trim()} », un code valable 15 minutes vient de lui être envoyé.`}
      </Text>

      <View style={styles.form}>
        {etape === 'demande' ? (
          <Input
            label="Téléphone ou e-mail"
            icon="person-outline"
            value={identifiant}
            onChangeText={setIdentifiant}
            placeholder="6 99 12 34 56 ou nom@exemple.cm"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="send"
            onSubmitEditing={demanderCode}
            error={erreurs.identifiant}
          />
        ) : (
          <>
            <Input
              label="Code reçu"
              value={code}
              onChangeText={(texte) => setCode(texte.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              error={erreurs.code}
            />
            <Input
              label="Nouveau mot de passe"
              value={motDePasse}
              onChangeText={setMotDePasse}
              placeholder={`${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum`}
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              error={erreurs.nouveauMotDePasse}
            />
            <Input
              label="Confirmer le mot de passe"
              value={confirmation}
              onChangeText={setConfirmation}
              placeholder="Retapez le mot de passe"
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              error={erreurs.confirmation}
            />
            <View style={styles.notice}>
              <Ionicons name="shield-checkmark-outline" size={16} color={couleurs.bleu} />
              <Text style={styles.noticeText}>Toutes vos sessions ouvertes seront fermées par sécurité.</Text>
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: 32, height: 40, justifyContent: 'center', marginLeft: -6 },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.bleuClair,
    marginTop: 16,
  },
  title: { color: couleurs.texte, fontSize: 24, fontWeight: '700', marginTop: 18 },
  subtitle: { color: couleurs.texteSecondaire, fontSize: 14, lineHeight: 20, marginTop: 8 },
  form: { marginTop: 24, gap: 18 },
  notice: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: rayon, backgroundColor: couleurs.bleuClair },
  noticeText: { flex: 1, color: couleurs.bleu, fontSize: 13, lineHeight: 18 },
});
