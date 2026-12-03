import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../../components/ui/ActionButton';

export default function SignupSuccess() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.message}>
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark" size={24} color="#16805D" />
          </View>

          <Text style={styles.title}>Compte créé</Text>

          <Text style={styles.subtitle}>
            Bienvenue sur LightWay. Votre compte est prêt.
          </Text>
        </View>

        <ActionButton
          label="Se connecter"
          onPress={() => router.replace('/login')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FAF8F5',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DDF4EA',
  },
  title: {
    color: '#272421',
    fontSize: 18,
    marginTop: 16,
  },
  subtitle: {
    color: '#78716C',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
  },
});