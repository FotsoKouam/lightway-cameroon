import { Image, StyleSheet, Text, View, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';
import Input from '../components/ui/Input';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../components/ui/ActionButton';
import { useRouter } from 'expo-router';
import { authApi, setTokens } from '../services/api';

export default function Login() {
  const [seSouvenir, setSeSouvenir] = useState(false);
  const [telephone, setTelephone] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [langue, setLangue] = useState<'FR' | 'EN'>('FR');
  const [chargement, setChargement] = useState(false);
  const router = useRouter();

  async function handleLogin() {
    if (!telephone.trim() || !motDePasse) {
      Alert.alert('Champs requis', 'Veuillez saisir votre identifiant et votre mot de passe.');
      return;
    }
    setChargement(true);
    try {
      const rep = await authApi.login(telephone.trim(), motDePasse);
      await setTokens(rep.accessToken, rep.refreshToken);
      router.replace('/home');
    } catch (err: unknown) {
      const e = err as { message?: string; status?: number };
      Alert.alert(
        'Connexion impossible',
        e?.message ?? 'Identifiant ou mot de passe incorrect.',
      );
    } finally {
      setChargement(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Image
          source={require('../../assets/splash-icon.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        <Text style={styles.tagline}>La route éclairée, la sécurité anticipée</Text>
        <Text style={styles.title}>Connexion</Text>
        <Text style={styles.subtitle}>Accédez à votre compte</Text>

        <View style={styles.languageSwitch}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setLangue('FR')}
            style={[styles.languageOption, langue === 'FR' && styles.languageSelected]}
          >
            <Text style={[styles.languageText, langue === 'FR' && styles.languageTextSelected]}>FR</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setLangue('EN')}
            style={[styles.languageOption, langue === 'EN' && styles.languageSelected]}
          >
            <Text style={[styles.languageText, langue === 'EN' && styles.languageTextSelected]}>EN</Text>
          </Pressable>
        </View>

        <View style={styles.form}>
          <Input
            label="Téléphone ou identifiant"
            value={telephone}
            onChangeText={setTelephone}
            placeholder="+237 6XX XX XX XX"
          />
          <Input
            label="Mot de passe"
            value={motDePasse}
            onChangeText={setMotDePasse}
            placeholder="Votre mot de passe"
            secure
          />
        </View>

        <View style={styles.optionsRow}>
          <View style={styles.rememberGroup}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: seSouvenir }}
              onPress={() => setSeSouvenir(!seSouvenir)}
              style={[styles.checkbox, seSouvenir && styles.checkboxChecked]}
            >
              {seSouvenir && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
            </Pressable>
            <Text style={styles.rememberText}>Se souvenir de moi</Text>
          </View>
          <Pressable accessibilityRole="button">
            <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
          </Pressable>
        </View>

        <ActionButton label={chargement ? 'Connexion…' : 'Se connecter'} onPress={handleLogin} />

        <View style={styles.signupFooter}>
          <Text style={styles.signupPrompt}>Pas encore de compte ?</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/signup/type')}>
            <Text style={styles.signupLink}>S'inscrire</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAF8F5' },
  content: { flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 24 },
  logo: { width: 280, height: 110, alignSelf: 'center' },
  tagline: { marginTop: 12, fontSize: 12, color: '#78716C', textAlign: 'center' },
  title: { marginTop: 20, fontSize: 26, fontWeight: '700', color: '#272421' },
  subtitle: { marginTop: 6, fontSize: 14, color: '#78716C' },
  languageSwitch: {
    flexDirection: 'row', alignSelf: 'center', marginTop: 16, padding: 4,
    borderRadius: 24, backgroundColor: '#EEEAE3',
  },
  languageOption: { width: 48, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  languageSelected: { backgroundColor: '#1E3A5F' },
  languageText: { color: '#64748B', fontSize: 12, fontWeight: '600' },
  languageTextSelected: { color: '#FFFFFF' },
  form: { width: '100%', marginTop: 28, gap: 16 },
  optionsRow: {
    width: '100%', flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginTop: 20,
  },
  rememberGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: {
    width: 20, height: 20, borderWidth: 1, borderColor: '#1E3A5F',
    borderRadius: 5, alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: '#1E3A5F' },
  rememberText: { color: '#64748B', fontSize: 13 },
  forgotText: { color: '#1E3A5F', fontSize: 13, fontWeight: '700' },
  signupFooter: { alignItems: 'center', marginTop: 36 },
  signupPrompt: { color: '#78716C', fontSize: 13 },
  signupLink: { color: '#C64E0B', fontSize: 14, fontWeight: '700', marginTop: 8 },
});
