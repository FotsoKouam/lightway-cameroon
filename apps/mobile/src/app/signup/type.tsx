import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import ActionButton from '../../components/ui/ActionButton';
import Screen from '../../components/ui/Screen';
import StepHeader from '../../components/ui/StepHeader';
import { AccountType, estOrganisation, signupStore } from '../../stores/signup-store';
import { couleurs, rayon } from '../../theme';

const accountTypes: {
  id: AccountType;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'UTILISATEUR', title: 'Utilisateur', subtitle: 'Piéton ou passager', icon: 'person-outline' },
  { id: 'CONDUCTEUR', title: 'Conducteur', subtitle: 'Navigation et alertes en route', icon: 'car-outline' },
  { id: 'INSTITUTION', title: 'Institution', subtitle: 'Mairie, ministère, forces de l’ordre…', icon: 'business-outline' },
  { id: 'ENTREPRISE', title: 'Entreprise', subtitle: 'Flotte, transport ou sécurité routière', icon: 'briefcase-outline' },
];

export default function SignupType() {
  const router = useRouter();
  const [selectedType, setSelectedType] = useState<AccountType>(signupStore.get('nature') ?? 'CONDUCTEUR');

  return (
    <Screen
      footer={
        <ActionButton
          label="Continuer"
          onPress={() => {
            signupStore.set('nature', selectedType);
            router.push('/signup/info');
          }}
        />
      }
    >
      <StepHeader step={1} total={3} title="Quel type de compte ?" subtitle="Choisissez celui qui vous correspond." />

      <View style={styles.optionsList} accessibilityRole="radiogroup">
        {accountTypes.map((account) => {
          const selected = selectedType === account.id;
          return (
            <Pressable
              key={account.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${account.title}, ${account.subtitle}`}
              onPress={() => setSelectedType(account.id)}
              style={[styles.card, selected && styles.cardSelected]}
            >
              <View style={[styles.iconWrap, selected && styles.iconWrapSelected]}>
                <Ionicons name={account.icon} size={22} color={selected ? couleurs.surface : couleurs.bleu} />
              </View>
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{account.title}</Text>
                <Text style={styles.cardSubtitle}>{account.subtitle}</Text>
              </View>
              <Ionicons
                name={selected ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={selected ? couleurs.bleu : couleurs.bordure}
              />
            </Pressable>
          );
        })}
      </View>

      {estOrganisation(selectedType) && (
        <View style={styles.notice}>
          <Ionicons name="information-circle-outline" size={18} color={couleurs.bleu} />
          <Text style={styles.noticeText}>
            Les comptes d’organisation sont activés après vérification par un administrateur LightWay.
          </Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  optionsList: { gap: 12, marginTop: 24 },
  card: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: couleurs.bordureDouce,
    borderRadius: rayon,
    backgroundColor: couleurs.surface,
  },
  cardSelected: { borderWidth: 2, borderColor: couleurs.bleu, backgroundColor: couleurs.bleuClair },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.bleuClair,
  },
  iconWrapSelected: { backgroundColor: couleurs.bleu },
  cardText: { flex: 1, gap: 3 },
  cardTitle: { color: couleurs.texte, fontSize: 16, fontWeight: '700' },
  cardSubtitle: { color: couleurs.texteSecondaire, fontSize: 13 },
  notice: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 20,
    padding: 12,
    borderRadius: rayon,
    backgroundColor: couleurs.bleuClair,
  },
  noticeText: { flex: 1, color: couleurs.bleu, fontSize: 13, lineHeight: 18 },
});
