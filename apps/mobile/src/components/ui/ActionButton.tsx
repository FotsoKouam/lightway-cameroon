import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { couleurs, rayon } from '../../theme';

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  style?: ViewStyle;
};

export default function ActionButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  style,
}: ActionButtonProps) {
  const inactif = disabled || loading;
  const couleurTexte = variant === 'primary' ? couleurs.surface : couleurs.bleu;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactif, busy: loading }}
      disabled={inactif}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        pressed && styles.pressed,
        inactif && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={couleurTexte} />
      ) : (
        <Text style={[styles.text, { color: couleurTexte }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    paddingHorizontal: 24,
    borderRadius: rayon,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: couleurs.bleu },
  secondary: { backgroundColor: couleurs.surface, borderWidth: 1.5, borderColor: couleurs.bleu },
  ghost: { backgroundColor: 'transparent' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.55 },
  text: { fontSize: 16, fontWeight: '700' },
});
