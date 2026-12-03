import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../../components/ui/ActionButton';

type AccountType = 'utilisateur' | 'conducteur' | 'institution' | 'entreprise';

const accountTypes = [
  {
    id: 'utilisateur',
    title: 'Utilisateur',
    subtitle: 'Piéton ou passager',
    icon: 'person-outline',
  },
  {
    id: 'conducteur',
    title: 'Conducteur',
    subtitle: 'Navigation et alertes',
    icon: 'car-outline',
  },
  {
    id: 'institution',
    title: 'Institution',
    subtitle: 'Partenaire public',
    icon: 'business-outline',
  },
  {
    id: 'entreprise',
    title: 'Entreprise',
    subtitle: 'Flotte ou sécurité routière',
    icon: 'briefcase-outline',
  },
] as const;

export default function SignupType() {
  const router = useRouter();
  const [selectedType, setSelectedType] =
    useState<AccountType>('conducteur');

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View>
          <View style={styles.stepHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Revenir à la page précédente"
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Ionicons name="chevron-back" size={24} color="#1E3A5F" />
            </Pressable>

            <Text style={styles.stepText}>Étape 1 sur 3</Text>
          </View>

          <View style={styles.progress}>
            <View style={[styles.progressSegment, styles.progressActive]} />
            <View style={styles.progressSegment} />
            <View style={styles.progressSegment} />
          </View>

          <Text style={styles.title}>Quel type de compte ?</Text>
          <Text style={styles.subtitle}>
            Choisissez celui qui vous correspond.
          </Text>

          <View style={styles.optionsList}>
            {accountTypes.map((account) => {
              const selected = selectedType === account.id;

              return (
                <Pressable
                  key={account.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedType(account.id)}
                  style={[
                    styles.card,
                    selected && styles.cardSelected,
                  ]}
                >
                  <Ionicons
                    name={account.icon}
                    size={22}
                    color="#1E3A5F"
                  />

                  <View style={styles.cardText}>
                    <Text style={styles.cardTitle}>
                      {account.title}
                    </Text>
                    <Text style={styles.cardSubtitle}>
                      {account.subtitle}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ActionButton
          label="Continuer"
          onPress={() => router.push('/signup/info')} />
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
  optionsList: {
    gap: 10,
    marginTop: 20,
  },
  card: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E5DED4',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  cardSelected: {
    borderWidth: 2,
    borderColor: '#1E3A5F',
    backgroundColor: '#EAF0F8',
  },
  cardText: {
    gap: 3,
  },
  cardTitle: {
    color: '#272421',
    fontSize: 13,
    fontWeight: '700',
  },
  cardSubtitle: {
    color: '#78716C',
    fontSize: 11,
  },
});