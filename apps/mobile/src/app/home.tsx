import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { profilApi } from '../services/api';

function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter(Boolean);
  return ((mots[0]?.[0] ?? '') + (mots[1]?.[0] ?? '')).toUpperCase();
}

export default function Home() {
  const router = useRouter();
  const [nom, setNom] = useState('');

  useEffect(() => {
    profilApi
      .lire()
      .then((compte) => setNom(compte.nom))
      .catch(() => setNom(''));
  }, []);

  const prenom = nom.trim().split(/\s+/)[0] ?? '';

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initiales(nom)}</Text>
          </View>

          <View style={styles.greeting}>
            <Text style={styles.greetingText}>Bonjour,</Text>
            <Text style={styles.name}>{prenom}</Text>
          </View>

          <Pressable style={styles.notification}>
            <Ionicons name="notifications-outline" size={22} color="#1E3A5F" />
          </Pressable>
        </View>

        <Pressable style={styles.search}>
          <Ionicons name="search-outline" size={18} color="#78716C" />
          <Text style={styles.searchText}>Rechercher une destination...</Text>
        </Pressable>

        <View style={styles.positionHeading}>
          <Text style={styles.sectionTitle}>Votre position</Text>
          <Text style={styles.expand}>Agrandir</Text>
        </View>

        <View style={styles.mapPlaceholder}>
          <View style={styles.locationLabel}>
            <View style={styles.blueDot} />
            <Text style={styles.locationText}>Vous êtes ici · Yaoundé</Text>
          </View>

          <View style={styles.routeLine} />

          <View style={styles.mapMarker}>
            <Ionicons name="navigate" size={16} color="#FFFFFF" />
          </View>

          <View style={styles.currentLocation} />
        </View>

        <View style={styles.bottomNav}>
          <View style={styles.navItem}>
            <Ionicons name="home" size={20} color="#1E3A5F" />
            <Text style={styles.activeNavText}>Accueil</Text>
          </View>

          <View style={styles.navItem}>
            <Ionicons name="location-outline" size={20} color="#78716C" />
            <Text style={styles.navText}>Carte</Text>
          </View>

          <View style={styles.navItem}>
            <Ionicons name="warning-outline" size={20} color="#78716C" />
            <Text style={styles.navText}>Alertes</Text>
          </View>

          <Pressable
            style={styles.navItem}
            onPress={() => router.push('/profile')}
          >
            <Ionicons name="person-outline" size={20} color="#78716C" />
            <Text style={styles.navText}>Profil</Text>
          </Pressable>
        </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#1E3A5F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  greeting: {
    flex: 1,
    marginLeft: 10,
  },
  greetingText: {
    color: '#78716C',
    fontSize: 12,
  },
  name: {
    color: '#1E3A5F',
    fontSize: 15,
    fontWeight: '700',
  },
  notification: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E5DED4',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    marginTop: 18,
  },
  searchText: {
    color: '#78716C',
    fontSize: 12,
  },
  positionHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 8,
  },
  sectionTitle: {
    color: '#272421',
    fontSize: 14,
    fontWeight: '700',
  },
  expand: {
    color: '#1E3A5F',
    fontSize: 12,
    fontWeight: '700',
  },
  mapPlaceholder: {
    height: 230,
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: '#E9F0E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationLabel: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  blueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3478F6',
  },
  locationText: {
    color: '#272421',
    fontSize: 10,
    fontWeight: '600',
  },
  routeLine: {
    position: 'absolute',
    width: '90%',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#1E3A5F',
    transform: [{ rotate: '-24deg' }],
  },
  mapMarker: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#168AC0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    top: 75,
    right: 55,
  },
  currentLocation: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#3478F6',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    position: 'absolute',
    left: '53%',
    top: '52%',
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5DED4',
    marginTop: 'auto',
  },
  navItem: {
    alignItems: 'center',
    gap: 4,
  },
  activeNavText: {
    color: '#1E3A5F',
    fontSize: 10,
    fontWeight: '700',
  },
  navText: {
    color: '#78716C',
    fontSize: 10,
  },
});