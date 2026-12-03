import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import Input from '../components/ui/Input';
import ActionButton from '../components/ui/ActionButton';

export default function EditProfile() {
  const router = useRouter();

  const [nom, setNom] = useState('Anina Ngo');
  const [telephone, setTelephone] = useState('+237 6XX XX XX XX');
  const [identifiant, setIdentifiant] = useState('aminata.ngo');
  const [langue, setLangue] = useState<'FR' | 'EN'>('FR');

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

            <Text style={styles.headerLabel}>Profil</Text>
          </View>

          <Text style={styles.title}>Modifier mon profil</Text>

          <View style={styles.form}>
            <Input
              label="Nom complet"
              value={nom}
              onChangeText={setNom}
              placeholder="Votre nom complet"
            />

            <Input
              label="Téléphone"
              value={telephone}
              onChangeText={setTelephone}
              placeholder="+237 6XX XX XX XX"
            />

            <Input
              label="Identifiant"
              value={identifiant}
              onChangeText={setIdentifiant}
              placeholder="Votre identifiant"
            />
          </View>

          <Text style={styles.languageLabel}>Langue</Text>

          <View style={styles.languageSwitch}>
            <Pressable
              onPress={() => setLangue('FR')}
              style={[
                styles.languageOption,
                langue === 'FR' && styles.languageSelected,
              ]}
            >
              <Text
                style={[
                  styles.languageText,
                  langue === 'FR' && styles.languageTextSelected,
                ]}
              >
                Français
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setLangue('EN')}
              style={[
                styles.languageOption,
                langue === 'EN' && styles.languageSelected,
              ]}
            >
              <Text
                style={[
                  styles.languageText,
                  langue === 'EN' && styles.languageTextSelected,
                ]}
              >
                English
              </Text>
            </Pressable>
          </View>
        </View>

        <ActionButton
          label="Enregistrer"
          onPress={() =>
            console.log('Profil à enregistrer :', {
              nom,
              telephone,
              identifiant,
              langue,
            })
          }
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
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 28,
    height: 32,
    justifyContent: 'center',
  },
  headerLabel: {
    color: '#78716C',
    fontSize: 12,
  },
  title: {
    color: '#272421',
    fontSize: 20,
    marginTop: 24,
  },
  form: {
    width: '100%',
    gap: 16,
    marginTop: 24,
  },
  languageLabel: {
    color: '#78716C',
    fontSize: 12,
    marginTop: 20,
    marginBottom: 6,
  },
  languageSwitch: {
    flexDirection: 'row',
    backgroundColor: '#EEEAE3',
    padding: 4,
    borderRadius: 10,
  },
  languageOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 7,
  },
  languageSelected: {
    backgroundColor: '#1E3A5F',
  },
  languageText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  languageTextSelected: {
    color: '#FFFFFF',
  },
});