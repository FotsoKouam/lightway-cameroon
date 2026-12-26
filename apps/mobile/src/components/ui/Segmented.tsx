import { Pressable, StyleSheet, Text, View } from 'react-native';
import { couleurs } from '../../theme';

type Option<T extends string> = { value: T; label: string };

type SegmentedProps<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
};

export default function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.track} accessibilityRole="radiogroup">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={[styles.option, selected && styles.optionSelected]}
            >
              <Text style={[styles.text, selected && styles.textSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { fontSize: 14, fontWeight: '500', color: couleurs.texte },
  track: { flexDirection: 'row', backgroundColor: couleurs.bascule, padding: 4, borderRadius: 10 },
  option: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 8 },
  optionSelected: { backgroundColor: couleurs.bleu },
  text: { color: '#64748B', fontSize: 14, fontWeight: '600' },
  textSelected: { color: couleurs.surface },
});
