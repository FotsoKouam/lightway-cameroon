import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../../components/ui/ActionButton';
import { signupStore } from '../../stores/signup-store';
import { couleurs } from '../../theme';

export default function SignupSuccess() {
  const router = useRouter();
  const { connecte, organisation } = useLocalSearchParams<{ connecte?: string; organisation?: string }>();
  const enAttente = organisation === '1';
  const dejaConnecte = connecte === '1';

  useEffect(() => {
    signupStore.reset();
  }, []);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.message}>
          <View style={[styles.circle, enAttente && styles.circlePending]}>
            <Ionicons
              name={enAttente ? 'time-outline' : 'checkmark'}
              size={36}
              color={enAttente ? couleurs.ocre : couleurs.succes}
            />
          </View>

          <Text style={styles.title} accessibilityRole="header">
            {enAttente ? 'Demande envoyée' : 'Compte créé'}
          </Text>

          <Text style={styles.subtitle}>
            {enAttente
              ? 'Un administrateur LightWay va vérifier votre organisation. Vous pourrez utiliser toutes les fonctionnalités dès la validation.'
              : dejaConnecte
                ? 'Bienvenue sur LightWay ! Vous êtes connecté.'
                : 'Bienvenue sur LightWay ! Connectez-vous pour commencer.'}
          </Text>
        </View>

        <ActionButton
          label={dejaConnecte ? 'Commencer' : 'Aller à la connexion'}
          onPress={() => router.replace(dejaConnecte ? '/home' : '/login')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: couleurs.fond },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 16 },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  circle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.succesClair,
  },
  circlePending: { backgroundColor: couleurs.ocreClair },
  title: { color: couleurs.texte, fontSize: 24, fontWeight: '700', marginTop: 20 },
  subtitle: { color: couleurs.texteSecondaire, fontSize: 15, lineHeight: 22, textAlign: 'center', marginTop: 10 },
});
