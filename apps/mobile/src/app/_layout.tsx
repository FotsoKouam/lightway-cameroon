import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { chargerTokens, definirSurSessionExpiree } from '../services/api';
import { couleurs } from '../theme';

export default function RootLayout() {
  const [pret, setPret] = useState(false);

  useEffect(() => {
    definirSurSessionExpiree(() => router.replace('/login'));
    // Les jetons doivent être lus avant d'afficher le premier écran
    chargerTokens().then(() => setPret(true));
  }, []);

  if (!pret) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: couleurs.fond }}>
        <ActivityIndicator size="large" color={couleurs.bleu} />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
