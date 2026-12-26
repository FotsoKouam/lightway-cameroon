import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { couleurs } from '../../theme';

type StepHeaderProps = {
  step: number;
  total: number;
  title: string;
  subtitle?: string;
};

export default function StepHeader({ step, total, title, subtitle }: StepHeaderProps) {
  const router = useRouter();

  return (
    <View>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Revenir à l'étape précédente"
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={24} color={couleurs.bleu} />
        </Pressable>
        <Text style={styles.stepText}>
          Étape {step} sur {total}
        </Text>
      </View>

      <View style={styles.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: step }}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[styles.segment, i < step && styles.segmentActive]} />
        ))}
      </View>

      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  backButton: { width: 32, height: 40, justifyContent: 'center', marginLeft: -6 },
  stepText: { color: couleurs.texteSecondaire, fontSize: 13 },
  progress: { flexDirection: 'row', gap: 6, marginTop: 8 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: couleurs.bordureDouce },
  segmentActive: { backgroundColor: couleurs.orangeProgression },
  title: { color: couleurs.texte, fontSize: 24, fontWeight: '700', marginTop: 24 },
  subtitle: { color: couleurs.texteSecondaire, fontSize: 14, lineHeight: 20, marginTop: 6 },
});
