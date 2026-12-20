import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, TextInput, ActivityIndicator, Alert, Linking, AppState } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useTheme } from '../context/ThemeContext';

const fcfa = (n) => Number(n || 0).toLocaleString('fr-FR') + ' FCFA';
const jour = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '');

// Paiement d'une vente terminée, comme sur le site : payer, code de remise, confirmer, signaler (acheteur) ; suivi et saisie du code (vendeur)
export default function PaiementVente({ enchereId, role, montant, gagnant }) {
  const { theme } = useTheme();
  const [etat, setEtat] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [action, setAction] = useState('');
  const [code, setCode] = useState('');
  const [motif, setMotif] = useState('');
  const [litige, setLitige] = useState(false);

  const charger = useCallback(async () => {
    try { setEtat(await api.get(`/paiements/ventes/${enchereId}`)); }
    catch (e) { /* rien : bloc masqué */ }
    finally { setChargement(false); }
  }, [enchereId]);

  useEffect(() => {
    charger();
    // Au retour de la page de paiement, on relit l'état
    const ab = AppState.addEventListener('change', (s) => { if (s === 'active') charger(); });
    return () => ab.remove();
  }, [charger]);

  const lancer = async (nom, fn) => {
    setAction(nom);
    try { await fn(); await charger(); }
    catch (e) { Alert.alert('Paiement', e.message); }
    finally { setAction(''); }
  };

  if (chargement) return (role === 'vendeur' || gagnant) ? <ActivityIndicator style={{ marginVertical: 12 }} color={theme.txt3} /> : null;

  const p = etat?.paiement;
  const statut = p?.statut;
  const delaiDepasse = etat?.limite_paiement && new Date(etat.limite_paiement) <= new Date();

  const Bloc = ({ couleur, fond, icone, titre, texte }) => (
    <View style={{ flexDirection: 'row', gap: 10, backgroundColor: fond, borderRadius: 12, padding: 14, marginTop: 14 }}>
      <Ionicons name={icone} size={20} color={couleur} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '800', color: theme.txt, fontSize: 14 }}>{titre}</Text>
        {texte ? <Text style={{ color: theme.txt2, fontSize: 13, marginTop: 2, lineHeight: 19 }}>{texte}</Text> : null}
      </View>
    </View>
  );
  const Bouton = ({ titre, onPress, nom, secondaire }) => (
    <TouchableOpacity onPress={onPress} disabled={!!action}
      style={{ marginTop: 10, borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: secondaire ? theme.card2 : theme.action, opacity: action ? 0.6 : 1 }}>
      {action === nom ? <ActivityIndicator color={secondaire ? theme.txt : '#FFFFFF'} />
        : <Text style={{ fontWeight: '800', fontSize: 15, color: secondaire ? theme.txt : '#FFFFFF' }}>{titre}</Text>}
    </TouchableOpacity>
  );
  const FormLitige = () => !litige ? (
    <TouchableOpacity onPress={() => setLitige(true)} style={{ marginTop: 10, alignItems: 'center' }}>
      <Text style={{ color: theme.txt2, fontWeight: '700', textDecorationLine: 'underline' }}>Signaler un problème</Text>
    </TouchableOpacity>
  ) : (
    <View style={{ marginTop: 10 }}>
      <TextInput value={motif} onChangeText={setMotif} multiline placeholder="Objet non remis, différent de l'annonce, abîmé…"
        placeholderTextColor={theme.txt3}
        style={{ backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.bd, borderRadius: 12, padding: 12, minHeight: 70, color: theme.txt }} />
      <Bouton titre="Envoyer à Dieulo" nom="litige" onPress={() => lancer('litige', async () => { await api.post(`/paiements/${p.id}/litige`, { motif }); setLitige(false); })} />
    </View>
  );

  // ── VENDEUR
  if (role === 'vendeur') {
    if (etat?.sans_acheteur) return <Bloc icone="time-outline" couleur={theme.txt2} fond={theme.card2} titre="Pas d'acheteur" texte="Aucun offrant n'a payé. Tu peux remettre l'objet en vente." />;
    if (!p || ['expire', 'echoue', 'annule', 'en_attente'].includes(statut)) return <Bloc icone="time-outline" couleur={theme.txt2} fond={theme.card2} titre="En attente du paiement" texte="L'acheteur doit payer avant que tu lui remettes l'objet." />;
    if (statut === 'bloque') {
      return (
        <View>
          <Bloc icone="shield-checkmark-outline" couleur={theme.gr} fond={theme.grl} titre="Paiement reçu, remets l'objet"
            texte={`${fcfa(p.montant)} sont bloqués par Dieulo. En remettant l'objet, demande à l'acheteur son code de remise et saisis-le ici. Tu recevras ${fcfa(p.montant_vendeur)} 3 jours après.`} />
          {p.essais_code_restants > 0 ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <TextInput value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad"
                placeholder="Code à 6 chiffres" placeholderTextColor={theme.txt3} maxLength={6}
                style={{ flex: 1, backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.bd, borderRadius: 12, paddingHorizontal: 14, fontSize: 20, fontWeight: '800', letterSpacing: 6, color: theme.txt }} />
              <TouchableOpacity disabled={code.length !== 6 || !!action}
                onPress={() => lancer('code', async () => { await api.post(`/paiements/${p.id}/remise`, { code }); setCode(''); })}
                style={{ backgroundColor: theme.action, borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center', opacity: code.length !== 6 ? 0.5 : 1 }}>
                {action === 'code' ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Valider</Text>}
              </TouchableOpacity>
            </View>
          ) : <Text style={{ color: theme.txt2, marginTop: 10 }}>Trop de codes erronés : l'acheteur doit confirmer la réception lui-même.</Text>}
        </View>
      );
    }
    if (statut === 'confirme') return <Bloc icone="checkmark-circle-outline" couleur={theme.gr} fond={theme.grl} titre="Remise confirmée" texte={`Tu recevras ${fcfa(p.montant_vendeur)} le ${jour(p.versement_prevu_le)}.`} />;
    if (statut === 'reverse') return <Bloc icone="checkmark-circle-outline" couleur={theme.gr} fond={theme.grl} titre="Argent versé" texte={`${fcfa(p.montant_vendeur)} versés (commission Dieulo : ${fcfa(p.commission)}).`} />;
    if (statut === 'litige') return <Bloc icone="alert-circle-outline" couleur={theme.bord} fond={theme.bordl} titre="Problème signalé par l'acheteur" texte="L'argent reste bloqué pendant que l'équipe Dieulo vérifie." />;
    return <Bloc icone="alert-circle-outline" couleur={theme.txt2} fond={theme.card2} titre="Acheteur remboursé" texte="Après vérification, l'acheteur a été remboursé." />;
  }

  // ── ANCIEN GAGNANT
  if (etat && etat.limite_paiement === undefined) {
    return etat.defaillant ? <Bloc icone="time-outline" couleur={theme.txt2} fond={theme.card2} titre="Vente proposée à un autre acheteur" texte="Tu n'as pas payé à temps." /> : null;
  }

  // ── GAGNANT
  if (!p || ['expire', 'echoue', 'annule', 'en_attente'].includes(statut)) {
    if (delaiDepasse && statut !== 'en_attente') return <Bloc icone="time-outline" couleur={theme.txt2} fond={theme.card2} titre="Délai de paiement dépassé" texte="La vente va être proposée à un autre acheteur." />;
    return (
      <View>
        {statut === 'echoue' && <Bloc icone="alert-circle-outline" couleur={theme.bord} fond={theme.bordl} titre="Le paiement n'a pas abouti" texte="Tu peux réessayer." />}
        <Bouton nom="payer" titre={statut === 'en_attente' ? 'Reprendre le paiement' : `Payer ${fcfa(p?.montant || montant)}`}
          onPress={() => lancer('payer', async () => { const r = await api.post(`/paiements/ventes/${enchereId}`); if (r.url_paiement) await Linking.openURL(r.url_paiement); })} />
        <Text style={{ color: theme.txt2, fontSize: 12, marginTop: 8, lineHeight: 18 }}>Wave, Orange Money, Free Money ou carte. Ton argent reste bloqué par Dieulo jusqu'à ce que tu confirmes avoir reçu l'objet.</Text>
      </View>
    );
  }
  if (statut === 'bloque') {
    return (
      <View>
        <View style={{ backgroundColor: theme.grl, borderRadius: 12, padding: 16, marginTop: 14 }}>
          <Text style={{ fontWeight: '800', color: theme.txt }}>Ton code de remise</Text>
          <Text style={{ fontSize: 32, fontWeight: '800', letterSpacing: 8, color: theme.gr, marginTop: 6 }}>{p.code_remise}</Text>
          <Text style={{ color: theme.txt2, fontSize: 13, marginTop: 6, lineHeight: 19 }}>Donne-le au vendeur seulement quand tu as l'objet en main et que tu l'as vérifié. Ton argent reste bloqué jusque-là.</Text>
        </View>
        <Bouton secondaire nom="confirmer" titre="J'ai reçu l'objet"
          onPress={() => Alert.alert('Confirmer la réception', "Tu as bien reçu l'objet et il correspond à l'annonce ?", [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Confirmer', onPress: () => lancer('confirmer', () => api.post(`/paiements/${p.id}/confirmer`)) },
          ])} />
        <FormLitige />
      </View>
    );
  }
  if (statut === 'confirme') return (
    <View>
      <Bloc icone="checkmark-circle-outline" couleur={theme.gr} fond={theme.grl} titre="Objet remis" texte={`Le vendeur sera payé le ${jour(p.versement_prevu_le)}. Un problème avec l'objet ? Signale-le avant cette date.`} />
      <FormLitige />
    </View>
  );
  if (statut === 'litige') return <Bloc icone="alert-circle-outline" couleur={theme.bord} fond={theme.bordl} titre="Problème signalé" texte="L'argent reste bloqué. L'équipe Dieulo examine la situation et va te contacter." />;
  if (statut === 'rembourse') return <Bloc icone="checkmark-circle-outline" couleur={theme.txt2} fond={theme.card2} titre="Remboursé" texte={`Tu as été remboursé de ${fcfa(p.montant)}.`} />;
  return <Bloc icone="checkmark-circle-outline" couleur={theme.gr} fond={theme.grl} titre="Achat terminé" texte="Le vendeur a été payé. Merci pour ton achat !" />;
}
