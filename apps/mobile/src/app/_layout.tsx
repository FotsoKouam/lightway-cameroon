import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { chargerTokens } from '../services/api';

export default function RootLayout() {
  const [pret, setPret] = useState(false);

  useEffect(() => {
    // On attend que les tokens soient lus depuis SecureStore
    // avant de rendre le moindre écran
    chargerTokens().then(() => setPret(true));
  }, []);

  if (!pret) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FAF8F5' }}>
        <ActivityIndicator size="large" color="#1E3A5F" />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
