import { Ref, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextInputInstance, TextInputProps, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { couleurs, rayon } from '../../theme';

type InputProps = Omit<TextInputProps, 'style' | 'secureTextEntry' | 'ref'> & {
  ref?: Ref<TextInputInstance>;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  secure?: boolean;
  error?: string;
  hint?: string;
  prefix?: string;
  icon?: keyof typeof Ionicons.glyphMap;
};

export default function Input({
  ref,
  label,
  secure = false,
  error,
  hint,
  prefix,
  icon,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const [hidden, setHidden] = useState(secure);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      <View
        style={[
          styles.fieldRow,
          props.editable === false && styles.fieldRowDisabled,
          focused && styles.fieldRowFocused,
          !!error && styles.fieldRowError,
        ]}
      >
        {icon && <Ionicons name={icon} size={18} color={couleurs.texteSecondaire} style={styles.icon} />}
        {prefix && (
          <View style={styles.prefix}>
            <Text style={styles.prefixText}>{prefix}</Text>
          </View>
        )}
        <TextInput
          ref={ref}
          {...props}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={couleurs.texteDiscret}
          secureTextEntry={secure && hidden}
          style={styles.input}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Afficher le mot de passe' : 'Masquer le mot de passe'}
            onPress={() => setHidden(!hidden)}
            hitSlop={8}
            style={styles.toggle}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={couleurs.texteSecondaire} />
          </Pressable>
        )}
      </View>

      {error ? (
        <View style={styles.messageRow}>
          <Ionicons name="alert-circle" size={14} color={couleurs.erreur} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={styles.hintText}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 6 },
  label: { fontSize: 14, fontWeight: '500', color: couleurs.texte },
  fieldRow: {
    width: '100%',
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: couleurs.bordure,
    borderRadius: rayon,
    backgroundColor: couleurs.surface,
    paddingLeft: 12,
    paddingRight: 4,
  },
  fieldRowDisabled: { backgroundColor: couleurs.champDesactive },
  fieldRowFocused: { borderColor: couleurs.bleu, borderWidth: 1.5 },
  fieldRowError: { borderColor: couleurs.erreur, borderWidth: 1.5 },
  icon: { marginRight: 8 },
  prefix: {
    paddingRight: 10,
    marginRight: 10,
    borderRightWidth: 1,
    borderRightColor: couleurs.bordureDouce,
  },
  prefixText: { fontSize: 16, fontWeight: '600', color: couleurs.texte },
  input: { flex: 1, minHeight: 50, paddingVertical: 12, fontSize: 16, color: couleurs.texte },
  toggle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  messageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  errorText: { flex: 1, color: couleurs.erreur, fontSize: 12, lineHeight: 16 },
  hintText: { color: couleurs.texteSecondaire, fontSize: 12, lineHeight: 16 },
});
