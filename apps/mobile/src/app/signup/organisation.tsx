import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import ActionButton from '../../components/ui/ActionButton';
import Input from '../../components/ui/Input';
import Screen from '../../components/ui/Screen';
import StepHeader from '../../components/ui/StepHeader';
import { creerCompte, etapePourChamp } from '../../services/inscription';
import { signupStore } from '../../stores/signup-store';
import { couleurs } from '../../theme';
import { erreursParChamp, estErreurApi, messageErreur } from '../../utils/erreurs';

const TYPES_INSTITUTION = ['Mairie / Commune', 'Ministère', 'Police / Gendarmerie', 'Hôpital', 'Établissement scolaire'];
const SECTEURS_ENTREPRISE = ['Transport de personnes', 'Logistique', 'Assurance', 'BTP', 'Auto-école'];

type Erreurs = Partial<Record<'nomOrganisation' | 'typeOuSecteur', string>>;

export default function SignupOrganisation() {
  const router = useRouter();
  const institution = signupStore.get('nature') === 'INSTITUTION';

  const [nomOrganisation, setNomOrganisation] = useState(
    (institution ? signupStore.get('nomInstitution') : signupStore.get('raisonSociale')) ?? '',
  );
  const [typeOuSecteur, setTypeOuSecteur] = useState(
    (institution ? signupStore.get('typeInstitution') : signupStore.get('secteurActivite')) ?? '',
  );
  const [tentative, setTentative] = useState(false);
  const [erreursServeur, setErreursServeur] = useState<Erreurs>({});
  const [chargement, setChargement] = useState(false);

  const suggestions = institution ? TYPES_INSTITUTION : SECTEURS_ENTREPRISE;

  function verifier(): Erreurs {
    const erreurs: Erreurs = {};
    if (nomOrganisation.trim().length < 2) {
      erreurs.nomOrganisation = institution ? "Saisissez le nom de l'institution." : 'Saisissez la raison sociale.';
    }
    if (typeOuSecteur.trim().length < 2) {
      erreurs.typeOuSecteur = institution ? "Précisez le type d'institution." : "Précisez le secteur d'activité.";
    }
    return erreurs;
  }

  const erreurs = { ...erreursServeur, ...(tentative ? verifier() : {}) };

  async function handleCreer() {
    setTentative(true);
    setErreursServeur({});
    if (Object.keys(verifier()).length > 0) {
      return;
    }
    if (institution) {
      signupStore.set('nomInstitution', nomOrganisation.trim());
      signupStore.set('typeInstitution', typeOuSecteur.trim());
    } else {
      signupStore.set('raisonSociale', nomOrganisation.trim());
      signupStore.set('secteurActivite', typeOuSecteur.trim());
    }

    setChargement(true);
    try {
      await creerCompte(false);
      router.replace({ pathname: '/signup/success', params: { organisation: '1' } });
    } catch (erreur) {
      const parChamp = erreursParChamp(erreur);
      setErreursServeur({
        nomOrganisation: parChamp.nomInstitution ?? parChamp.raisonSociale,
        typeOuSecteur: parChamp.typeInstitution ?? parChamp.secteurActivite,
      });
      const champInfo = Object.keys(parChamp).find((champ) => etapePourChamp(champ) === '/signup/info');
      const conflit = estErreurApi(erreur) && erreur.status === 409;
      Alert.alert(
        'Inscription impossible',
        conflit ? 'Ce téléphone ou cet e-mail est déjà utilisé par un autre compte.' : messageErreur(erreur),
        conflit || champInfo
          ? [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Corriger', onPress: () => router.navigate('/signup/info') },
            ]
          : undefined,
      );
    } finally {
      setChargement(false);
    }
  }

  return (
    <Screen footer={<ActionButton label="Envoyer ma demande" loading={chargement} onPress={handleCreer} />}>
      <StepHeader
        step={3}
        total={3}
        title={institution ? 'Votre institution' : 'Votre entreprise'}
        subtitle="Ces informations permettent à un administrateur de vérifier votre organisation."
      />

      <View style={styles.form}>
        <Input
          label={institution ? "Nom de l'institution" : 'Raison sociale'}
          value={nomOrganisation}
          onChangeText={setNomOrganisation}
          placeholder={institution ? 'Ex. Communauté urbaine de Yaoundé' : 'Ex. Transco SARL'}
          autoCapitalize="words"
          error={erreurs.nomOrganisation}
        />

        <View style={styles.groupe}>
          <Input
            label={institution ? "Type d'institution" : "Secteur d'activité"}
            value={typeOuSecteur}
            onChangeText={setTypeOuSecteur}
            placeholder="Choisissez ou saisissez"
            autoCapitalize="sentences"
            error={erreurs.typeOuSecteur}
          />
          <View style={styles.chips}>
            {suggestions.map((suggestion) => {
              const selected = suggestion === typeOuSecteur;
              return (
                <Pressable
                  key={suggestion}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setTypeOuSecteur(suggestion)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{suggestion}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { marginTop: 24, gap: 18 },
  groupe: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: couleurs.bordure,
    backgroundColor: couleurs.surface,
  },
  chipSelected: { borderColor: couleurs.bleu, backgroundColor: couleurs.bleuClair },
  chipText: { color: couleurs.texte, fontSize: 13 },
  chipTextSelected: { color: couleurs.bleu, fontWeight: '600' },
});
