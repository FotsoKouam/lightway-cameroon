import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import Input from '../components/ui/Input';
import ActionButton from '../components/ui/ActionButton';
import { profilApi } from '../services/api';
import { messageErreur } from '../utils/erreurs';

export default function ChangePassword() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [chargement, setChargement] = useState(false);

  const passwordsDoNotMatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  async function handleSauvegarder() {
    if (passwordsDoNotMatch || !currentPassword || newPassword.length < 8) {
      Alert.alert('Champs requis', 'Saisissez votre mot de passe actuel et un nouveau mot de passe de 8 caractères minimum.');
      return;
    }
    setChargement(true);
    try {
      await profilApi.changerMotDePasse(currentPassword, newPassword);
      Alert.alert('Succès', 'Mot de passe modifié.', [{ text: 'OK', onPress: () => router.back() }]);
    } catch (err: unknown) {
      Alert.alert('Erreur', messageErreur(err, 'Mot de passe actuel incorrect.'));
    } finally {
      setChargement(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Revenir au profil"
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Ionicons name="chevron-back" size={24} color="#1E3A5F" />
            </Pressable>
            <Text style={styles.backLabel}>Profil</Text>
          </View>

          <Text style={styles.title}>Changer le mot de passe</Text>

          <View style={styles.form}>
            <Input
              label="Mot de passe actuel"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Votre mot de passe actuel"
              secure
            />
            <Input
              label="Nouveau mot de passe"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="8 caractères minimum"
              secure
            />
            <Input
              label="Confirmer le mot de passe"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Retapez le nouveau mot de passe"
              secure
              error={passwordsDoNotMatch ? 'Les mots de passe ne correspondent pas.' : undefined}
            />
          </View>
        </View>

        <ActionButton label="Enregistrer" loading={chargement} onPress={handleSauvegarder} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F5' },
  content: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center' },
  backButton: { width: 28, height: 32, justifyContent: 'center' },
  backLabel: { color: '#78716C', fontSize: 12 },
  title: { color: '#272421', fontSize: 20, marginTop: 24 },
  form: { width: '100%', gap: 16, marginTop: 24 },
});
