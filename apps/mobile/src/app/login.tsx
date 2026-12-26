import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInputInstance, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import ActionButton from '../components/ui/ActionButton';
import Input from '../components/ui/Input';
import Screen from '../components/ui/Screen';
import { authApi, setTokens } from '../services/api';
import { couleurs, rayon } from '../theme';
import { estErreurApi, messageErreur } from '../utils/erreurs';
import { telephoneValide } from '../utils/identifiant';

// Une saisie faite uniquement de chiffres (et de séparateurs) est un téléphone
function ressembleATelephone(saisie: string): boolean {
  return /^\+?[\d\s.()-]+$/.test(saisie.trim());
}

export default function Login() {
  const router = useRouter();
  const [identifiant, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [seSouvenir, setSeSouvenir] = useState(true);
  const [chargement, setChargement] = useState(false);
  const [erreurs, setErreurs] = useState<{ identifiant?: string; motDePasse?: string }>({});
  const [erreurGenerale, setErreurGenerale] = useState('');
  const champMotDePasse = useRef<TextInputInstance>(null);

  function verifier() {
    const resultat: typeof erreurs = {};
    if (!identifiant.trim()) {
      resultat.identifiant = 'Saisissez votre téléphone ou votre e-mail.';
    } else if (ressembleATelephone(identifiant) && !telephoneValide(identifiant)) {
      resultat.identifiant = 'Numéro invalide : 9 chiffres commençant par 6 ou 2.';
    }
    if (!motDePasse) {
      resultat.motDePasse = 'Saisissez votre mot de passe.';
    }
    return resultat;
  }

  async function handleLogin() {
    const probleme = verifier();
    setErreurs(probleme);
    setErreurGenerale('');
    if (Object.keys(probleme).length > 0) {
      return;
    }
    setChargement(true);
    try {
      const rep = await authApi.login(identifiant.trim(), motDePasse);
      await setTokens(rep.accessToken, rep.refreshToken, seSouvenir);
      router.replace('/home');
    } catch (err: unknown) {
      setErreurGenerale(
        estErreurApi(err) && err.code === 'INVALID_CREDENTIALS'
          ? 'Téléphone, e-mail ou mot de passe incorrect.'
          : messageErreur(err, 'Connexion impossible. Réessayez.'),
      );
    } finally {
      setChargement(false);
    }
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Image source={require('../../assets/splash-icon.png')} style={styles.logo} resizeMode="contain" />
        <Text style={styles.tagline}>La route éclairée, la sécurité anticipée</Text>
        <Text style={styles.title} accessibilityRole="header">
          Connexion
        </Text>
        <Text style={styles.subtitle}>Heureux de vous revoir</Text>
      </View>

      <View style={styles.form}>
        <Input
          label="Téléphone ou e-mail"
          icon="person-outline"
          value={identifiant}
          onChangeText={setIdentifiant}
          placeholder="6 99 12 34 56 ou nom@exemple.cm"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          keyboardType="email-address"
          returnKeyType="next"
          onSubmitEditing={() => champMotDePasse.current?.focus()}
          error={erreurs.identifiant}
        />
        <Input
          ref={champMotDePasse}
          label="Mot de passe"
          icon="lock-closed-outline"
          value={motDePasse}
          onChangeText={setMotDePasse}
          placeholder="Votre mot de passe"
          secure
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleLogin}
          error={erreurs.motDePasse}
        />
      </View>

      <View style={styles.optionsRow}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: seSouvenir }}
          onPress={() => setSeSouvenir(!seSouvenir)}
          hitSlop={8}
          style={styles.rememberGroup}
        >
          <View style={[styles.checkbox, seSouvenir && styles.checkboxChecked]}>
            {seSouvenir && <Ionicons name="checkmark" size={14} color={couleurs.surface} />}
          </View>
          <Text style={styles.rememberText}>Rester connecté</Text>
        </Pressable>
        <Pressable
          accessibilityRole="link"
          hitSlop={8}
          onPress={() => router.push({ pathname: '/forgot-password', params: { identifiant: identifiant.trim() } })}
        >
          <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
        </Pressable>
      </View>

      {erreurGenerale !== '' && (
        <View style={styles.errorBox} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={18} color={couleurs.erreur} />
          <Text style={styles.errorBoxText}>{erreurGenerale}</Text>
        </View>
      )}

      <ActionButton label="Se connecter" loading={chargement} onPress={handleLogin} style={styles.submit} />

      <View style={styles.signupFooter}>
        <Text style={styles.signupPrompt}>Pas encore de compte ?</Text>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => router.push('/signup/type')}>
          <Text style={styles.signupLink}>Créer un compte</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', paddingTop: 8 },
  logo: { width: 240, height: 96 },
  tagline: { marginTop: 8, fontSize: 12, color: couleurs.texteSecondaire, textAlign: 'center' },
  title: { marginTop: 20, fontSize: 28, fontWeight: '700', color: couleurs.texte },
  subtitle: { marginTop: 4, fontSize: 15, color: couleurs.texteSecondaire },
  form: { width: '100%', marginTop: 28, gap: 18 },
  optionsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
  },
  rememberGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    borderColor: couleurs.bleu,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: couleurs.bleu },
  rememberText: { color: couleurs.texte, fontSize: 14 },
  forgotText: { color: couleurs.bleu, fontSize: 14, fontWeight: '700' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 18,
    padding: 12,
    borderRadius: rayon,
    backgroundColor: couleurs.erreurClair,
  },
  errorBoxText: { flex: 1, color: couleurs.erreur, fontSize: 14, lineHeight: 20 },
  submit: { marginTop: 24 },
  signupFooter: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 28 },
  signupPrompt: { color: couleurs.texteSecondaire, fontSize: 14 },
  signupLink: { color: couleurs.lien, fontSize: 14, fontWeight: '700' },
});
