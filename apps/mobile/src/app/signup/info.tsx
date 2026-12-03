import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import Input from '../../components/ui/Input';
import ActionButton from '../../components/ui/ActionButton';

export default function SignupInfo() {
  const [langue, setLangue] = useState<'FR' | 'EN'>('FR');
  const router = useRouter();
  const [nom, setNom] = useState('');
  const [telephone, setTelephone] = useState('');
  
  const [motDePasse, setMotDePasse] = useState('');

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View>
          <View style={styles.stepHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Revenir au choix du compte"
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Ionicons name="chevron-back" size={24} color="#1E3A5F" />
            </Pressable>

            <Text style={styles.stepText}>Étape 2 sur 3</Text>
          </View>

          <View style={styles.progress}>
            <View style={[styles.progressSegment, styles.progressActive]} />
            <View style={[styles.progressSegment, styles.progressActive]} />
            <View style={styles.progressSegment} />
          </View>

          <Text style={styles.title}>Vos informations</Text>
          <Text style={styles.subtitle}>
            Renseignez vos informations personnelles.
          </Text>
        </View>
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
                label="Mot de passe"
                value={motDePasse}
                onChangeText={setMotDePasse}
                placeholder="8 caractères minimum"
                secure
            />
         </View>
         <View style={styles.languageSection}>
            <Text style={styles.languageLabel}>Langue</Text>

            <View style={styles.languageSwitch}>
                <Pressable
                onPress={() => setLangue('FR')}
                style={[
                    styles.languageOption,
                    langue === 'FR' && styles.languageSelected,
                ]}
                >
                <Text style={[styles.languageText, langue === 'FR' && styles.languageTextSelected]}>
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
                <Text style={[styles.languageText, langue === 'EN' && styles.languageTextSelected]}>
                    English
                </Text>
                </Pressable>
            </View>
         </View>
          <ActionButton
            label="Continuer"
            onPress={() => router.push('/signup/location')}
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
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 28,
    height: 32,
    justifyContent: 'center',
    marginRight: 4,
  },
  stepText: {
    color: '#78716C',
    fontSize: 12,
  },
  progress: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5DED4',
  },
  progressActive: {
    backgroundColor: '#E96B24',
  },
  title: {
    color: '#272421',
    fontSize: 22,
    fontWeight: '700',
    marginTop: 24,
  },
  subtitle: {
    color: '#78716C',
    fontSize: 13,
    marginTop: 6,
  },
  form: {
  width: '100%',
  marginTop: 24,
  gap: 16,
},

languageSection: {
  marginTop: 20,
},

languageLabel: {
  color: '#78716C',
  fontSize: 12,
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