import { Image, StyleSheet,View, Text} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

export default function Index() {
    const router = useRouter();

   useEffect(() => {
        const timer = setTimeout(() => {
            router.replace('/login');
        }, 3000);

        return () => clearTimeout(timer);
        }, [router]);
  return (
    <LinearGradient
      colors={['#1E3A5F', '#0B1320']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.screen}
    >
      <StatusBar style="light" />

      <SafeAreaView style={styles.content}>

       <View style={styles.brandHeader}>
            <Image
                source={require('../../assets/logo-icone.png')}
                style={styles.logoIcon}
                resizeMode="contain"
            />

            <View style={styles.brandText}>
                <Text style={styles.brandName}>LightWay</Text>
                <Text style={styles.brandCountry}>CAMEROON</Text>
            </View>
        </View>

        <View style={styles.markerArea}>
           
            <Image
            source={require('../../assets/route-lightway.png')}
            style={styles.roadImage}
            resizeMode="contain"
            />

            <View style={styles.marker}>
                <View style={styles.outerRing} />
                <View style={styles.innerRing} />
                <View style={styles.pin} />
            </View>
        </View>
        <View style={styles.footer}>
            <Text style={styles.slogan}>
                Roulez informé,{'\n'}
                <Text style={styles.sloganOrange}>arrivez en sécurité.</Text>
            </Text>

            <Text style={styles.subtitle}>
                Votre GPS camerounais de prévention routière
            </Text>
            <View style={styles.progressTrack}>
                <View style={styles.progressFill} />
            </View>

            <Text style={styles.progressLabel}>Préparation de la carte...</Text>
         </View>

      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  logo: {
    width: 160,
    height: 48,
  },
  marker: {
  width: 136,
  height: 136,
  alignSelf: 'center',
  alignItems: 'center',
  justifyContent: 'center',
},
outerRing: {
  position: 'absolute',
  width: 136,
  height: 136,
  borderRadius: 68,
  borderWidth: 1.5,
  borderColor: 'rgba(217, 107, 39, 0.35)',
},
innerRing: {
  position: 'absolute',
  width: 100,
  height: 100,
  borderRadius: 50,
  borderWidth: 1.5,
  borderColor: 'rgba(217, 107, 39, 0.5)',
},
pin: {
  width: 60,
  height: 60,
  borderRadius: 30,
  backgroundColor: '#D96B27',
},
markerArea: {
  height: 320,
  marginTop: 48,
  alignItems: 'center',
  position: 'relative',
},
roadImage: {
 position: 'absolute',
  top: 95,
  width: 325,
  height: 260,
  alignSelf: 'center',
},

footer: {
  alignItems: 'center',
  marginTop: 'auto',
  paddingBottom: 24,
},

slogan: {
  color: '#FFFFFF',
  fontSize: 20,
  fontWeight: '700',
  textAlign: 'center',
  lineHeight: 29,
},

sloganOrange: {
  color: '#e9813b',
},

subtitle: {
  color: '#B8C2D0',
  fontSize: 12,
  textAlign: 'center',
  marginTop: 8,
},
progressTrack: {
  width: 184,
  height: 4,
  backgroundColor: 'rgba(255, 255, 255, 0.25)',
  borderRadius: 2,
  marginTop: 48,
},

progressFill: {
  width: '40%',
  height: '100%',
  backgroundColor: '#FFFFFF',
  borderRadius: 2,
},

progressLabel: {
  color: '#B8C2D0',
  fontSize: 10,
  marginTop: 12,
},

brandHeader: {
  flexDirection: 'row',
  alignItems: 'center',
},

logoIcon: {
  width: 48,
  height: 48,
},

brandName: {
  color: '#FFFFFF',
  fontSize: 14,
 
},

brandCountry: {
  color: '#F47A2A',
  fontSize: 8,
  marginTop: 2,
},
brandText: {
  marginLeft: 12,
},
});