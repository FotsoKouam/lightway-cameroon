import { useRef, useState } from 'react';
import { StyleSheet, TextInputInstance, View } from 'react-native';
import { useRouter } from 'expo-router';
import ActionButton from '../../components/ui/ActionButton';
import Input from '../../components/ui/Input';
import Screen from '../../components/ui/Screen';
import Segmented from '../../components/ui/Segmented';
import StepHeader from '../../components/ui/StepHeader';
import type { Langue } from '../../services/api';
import { estOrganisation, ModeIdentifiant, signupStore } from '../../stores/signup-store';
import {
  chiffresTelephone,
  emailValide,
  formaterTelephone,
  telephoneInternational,
  telephoneValide,
} from '../../utils/identifiant';

const LONGUEUR_MIN_MOT_DE_PASSE = 8;

type Erreurs = Partial<Record<'nom' | 'identifiant' | 'motDePasse' | 'confirmation', string>>;

function valeurInitialeIdentifiant(mode: ModeIdentifiant): string {
  const identifiant = signupStore.get('identifiant') ?? '';
  if (mode === 'telephone') {
    return identifiant.startsWith('+237') ? formaterTelephone(identifiant) : '';
  }
  return identifiant.includes('@') ? identifiant : '';
}

export default function SignupInfo() {
  const router = useRouter();
  const nature = signupStore.get('nature');
  const organisation = estOrganisation(nature);

  const modeInitial = signupStore.get('modeIdentifiant') ?? (organisation ? 'email' : 'telephone');
  const [nom, setNom] = useState(signupStore.get('nom') ?? '');
  const [mode, setMode] = useState<ModeIdentifiant>(modeInitial);
  const [telephone, setTelephone] = useState(modeInitial === 'telephone' ? valeurInitialeIdentifiant('telephone') : '');
  const [email, setEmail] = useState(modeInitial === 'email' ? valeurInitialeIdentifiant('email') : '');
  const [motDePasse, setMotDePasse] = useState(signupStore.get('motDePasse') ?? '');
  const [confirmation, setConfirmation] = useState(signupStore.get('motDePasse') ?? '');
  const [langue, setLangue] = useState<Langue>(signupStore.get('langue') ?? 'FR');
  const [tentative, setTentative] = useState(false);

  const champIdentifiant = useRef<TextInputInstance>(null);
  const champMotDePasse = useRef<TextInputInstance>(null);
  const champConfirmation = useRef<TextInputInstance>(null);

  function verifier(): Erreurs {
    const erreurs: Erreurs = {};
    if (nom.trim().length < 2) {
      erreurs.nom = 'Saisissez votre nom (2 caractères minimum).';
    }
    if (mode === 'telephone' && !telephoneValide(telephone)) {
      erreurs.identifiant = 'Numéro invalide : 9 chiffres commençant par 6 ou 2.';
    }
    if (mode === 'email' && !emailValide(email)) {
      erreurs.identifiant = 'Adresse e-mail invalide.';
    }
    if (motDePasse.length < LONGUEUR_MIN_MOT_DE_PASSE) {
      erreurs.motDePasse = `${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum.`;
    }
    if (confirmation !== motDePasse) {
      erreurs.confirmation = 'Les mots de passe ne correspondent pas.';
    }
    return erreurs;
  }

  const erreurs = tentative ? verifier() : {};

  function handleContinuer() {
    setTentative(true);
    if (Object.keys(verifier()).length > 0) {
      return;
    }
    signupStore.set('nom', nom.trim());
    signupStore.set('modeIdentifiant', mode);
    signupStore.set('identifiant', mode === 'telephone' ? telephoneInternational(telephone) : email.trim().toLowerCase());
    signupStore.set('motDePasse', motDePasse);
    signupStore.set('langue', langue);
    router.push(organisation ? '/signup/organisation' : '/signup/location');
  }

  return (
    <Screen footer={<ActionButton label="Continuer" onPress={handleContinuer} />}>
      <StepHeader
        step={2}
        total={3}
        title="Vos informations"
        subtitle={
          organisation
            ? 'Les coordonnées de la personne qui gère le compte.'
            : 'Votre numéro de téléphone vous servira à vous connecter.'
        }
      />

      <View style={styles.form}>
        <Input
          label={organisation ? 'Nom du responsable' : 'Nom complet'}
          value={nom}
          onChangeText={setNom}
          placeholder="Ex. Jean Mbarga"
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => champIdentifiant.current?.focus()}
          error={erreurs.nom}
        />

        <Segmented
          label="Je me connecterai avec"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'telephone', label: 'Téléphone' },
            { value: 'email', label: 'E-mail' },
          ]}
        />

        {mode === 'telephone' ? (
          <Input
            ref={champIdentifiant}
            label="Numéro de téléphone"
            prefix="+237"
            value={telephone}
            onChangeText={(texte) => setTelephone(formaterTelephone(texte))}
            placeholder="6 99 12 34 56"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            maxLength={13}
            returnKeyType="next"
            onSubmitEditing={() => champMotDePasse.current?.focus()}
            error={erreurs.identifiant}
            hint={chiffresTelephone(telephone).length === 0 ? 'Numéro MTN, Orange, Camtel ou Nexttel.' : undefined}
          />
        ) : (
          <Input
            ref={champIdentifiant}
            label="Adresse e-mail"
            value={email}
            onChangeText={setEmail}
            placeholder="nom@exemple.cm"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => champMotDePasse.current?.focus()}
            error={erreurs.identifiant}
          />
        )}

        <Input
          ref={champMotDePasse}
          label="Mot de passe"
          value={motDePasse}
          onChangeText={setMotDePasse}
          placeholder={`${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum`}
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => champConfirmation.current?.focus()}
          error={erreurs.motDePasse}
          hint="Mélangez lettres, chiffres et majuscules pour plus de sécurité."
        />

        <Input
          ref={champConfirmation}
          label="Confirmer le mot de passe"
          value={confirmation}
          onChangeText={setConfirmation}
          placeholder="Retapez le mot de passe"
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={handleContinuer}
          error={erreurs.confirmation}
        />

        <Segmented
          label="Langue de l’application"
          value={langue}
          onChange={setLangue}
          options={[
            { value: 'FR', label: 'Français' },
            { value: 'EN', label: 'English' },
          ]}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', marginTop: 24, gap: 18 },
});
