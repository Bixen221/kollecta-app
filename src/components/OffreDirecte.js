import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import api from '../services/api';
import { useTheme } from '../context/ThemeContext';

const fcfa = (n) => Number(n || 0).toLocaleString('fr-FR') + ' FCFA';
const heure = (d) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const chiffres = (v) => Number(String(v).replace(/\D/g, '')) || 0;

// Pas d'enchère adapté au prix, identique au site
export const pasPour = (prix) => (prix < 50000 ? 1000 : prix < 250000 ? 5000 : prix < 1000000 ? 10000 : prix < 5000000 ? 25000 : 50000);

// Acheteur : acheter tout de suite, faire une offre directe, suivre son offre et répondre aux contre-offres
export default function OffreDirecte({ enchereId, prixImmediat, offreActuelle, onAchat }) {
  const { theme } = useTheme();
  const [mesOffres, setMesOffres] = useState([]);
  const [fenetre, setFenetre] = useState(false);
  const [saisie, setSaisie] = useState('');
  const [message, setMessage] = useState('');
  const [action, setAction] = useState('');

  const charger = useCallback(async () => {
    try { setMesOffres((await api.get(`/offres-directes/ventes/${enchereId}`)).offres || []); } catch { /* rien */ }
  }, [enchereId]);
  useEffect(() => { charger(); }, [charger]);

  const lancer = async (nom, fn) => {
    setAction(nom);
    try { await fn(); await charger(); } catch (e) { Alert.alert('Offre', e.message); } finally { setAction(''); }
  };

  if (!prixImmediat || offreActuelle >= prixImmediat) return null;

  const derniere = mesOffres[0];
  const pas = pasPour(prixImmediat);
  const montant = chiffres(saisie);
  const valide = montant > offreActuelle && montant < prixImmediat;
  const suggestions = [0.85, 0.9, 0.95].map((r) => Math.round((prixImmediat * r) / pas) * pas)
    .filter((m, i, t) => m > offreActuelle && m < prixImmediat && t.indexOf(m) === i);

  const acheter = () => Alert.alert('Acheter maintenant', `La vente s'arrête et tu t'engages à payer ${fcfa(prixImmediat)}.`, [
    { text: 'Annuler', style: 'cancel' },
    { text: `Acheter à ${fcfa(prixImmediat)}`, onPress: () => lancer('achat', async () => { await api.post(`/offres-directes/ventes/${enchereId}/achat-immediat`); onAchat(); }) },
  ]);

  const btn = (titre, onPress, nom, contour) => (
    <TouchableOpacity onPress={onPress} disabled={!!action}
      style={{ marginTop: 10, borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: contour ? 'transparent' : theme.action, borderWidth: contour ? 2 : 0, borderColor: theme.action, opacity: action ? 0.6 : 1 }}>
      {action === nom ? <ActivityIndicator color={contour ? theme.action : '#FFFFFF'} /> : <Text style={{ fontWeight: '800', fontSize: 15, color: contour ? theme.action : '#FFFFFF' }}>{titre}</Text>}
    </TouchableOpacity>
  );

  return (
    <View style={{ marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: theme.bd }}>
      {btn(`Acheter maintenant à ${fcfa(prixImmediat)}`, acheter, 'achat')}

      {derniere?.statut === 'contre_offre' ? (
        <View style={{ backgroundColor: theme.orl, borderRadius: 12, padding: 14, marginTop: 10 }}>
          <Text style={{ fontWeight: '800', color: theme.txt }}>Le vendeur te propose {fcfa(derniere.contre_montant)}</Text>
          <Text style={{ color: theme.txt2, fontSize: 12, marginTop: 2 }}>Ton offre : {fcfa(derniere.montant)} · réponds avant le {heure(derniere.expire_le)}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>{btn('Accepter', () => lancer('accepter', async () => { await api.post(`/offres-directes/${derniere.id}/accepter-contre-offre`); onAchat(); }), 'accepter')}</View>
            <View style={{ flex: 1 }}>{btn('Refuser', () => lancer('refuser', () => api.post(`/offres-directes/${derniere.id}/refuser-contre-offre`)), 'refuser', true)}</View>
          </View>
        </View>
      ) : derniere?.statut === 'en_attente' ? (
        <View style={{ backgroundColor: theme.card2, borderRadius: 12, padding: 14, marginTop: 10 }}>
          <Text style={{ fontWeight: '800', color: theme.txt }}>Offre de {fcfa(derniere.montant)} envoyée</Text>
          <Text style={{ color: theme.txt2, fontSize: 13, marginTop: 2 }}>Le vendeur a jusqu'au {heure(derniere.expire_le)} pour répondre.</Text>
          <TouchableOpacity onPress={() => setFenetre(true)}><Text style={{ color: theme.txt2, fontWeight: '700', textDecorationLine: 'underline', marginTop: 6 }}>Faire une autre offre</Text></TouchableOpacity>
        </View>
      ) : (
        <>
          {derniere && ['refusee', 'expiree'].includes(derniere.statut) && (
            <Text style={{ color: theme.txt2, marginTop: 10 }}>{derniere.statut === 'refusee' ? `Ton offre de ${fcfa(derniere.montant)} a été refusée.` : `Ton offre de ${fcfa(derniere.montant)} a expiré.`}</Text>
          )}
          {btn('Faire une offre', () => setFenetre(true), 'ouvrir', true)}
        </>
      )}

      <Modal visible={fenetre} transparent animationType="slide" onRequestClose={() => setFenetre(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' }}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setFenetre(false)} />
          <View style={{ backgroundColor: theme.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: theme.txt, textAlign: 'center' }}>Faire une offre</Text>
            <Text style={{ fontWeight: '700', color: theme.txt, textAlign: 'center', marginTop: 8 }}>Achat immédiat : {fcfa(prixImmediat)}</Text>
            <Text style={{ color: theme.txt2, fontSize: 12, textAlign: 'center' }}>Enchère actuelle : {fcfa(offreActuelle)}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: theme.bd, marginTop: 18, paddingBottom: 6 }}>
              <TextInput value={montant ? montant.toLocaleString('fr-FR') : ''} onChangeText={setSaisie} keyboardType="number-pad" placeholder="Montant"
                placeholderTextColor={theme.txt3} autoFocus
                style={{ flex: 1, textAlign: 'center', fontSize: 34, fontWeight: '800', color: theme.txt }} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: theme.txt2 }}>FCFA</Text>
            </View>
            <Text style={{ color: theme.bord, textAlign: 'center', minHeight: 18, marginTop: 6, fontSize: 13 }}>
              {!montant ? '' : montant <= offreActuelle ? `Ton offre doit dépasser ${fcfa(offreActuelle)}.` : montant >= prixImmediat ? 'À ce prix, achète directement.' : ''}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              {suggestions.map((s) => (
                <TouchableOpacity key={s} onPress={() => setSaisie(String(s))}
                  style={{ flex: 1, borderWidth: 1, borderColor: theme.action, borderRadius: 999, paddingVertical: 10, alignItems: 'center', backgroundColor: montant === s ? theme.action : 'transparent' }}>
                  <Text style={{ fontWeight: '700', color: montant === s ? '#FFFFFF' : theme.action }}>{s.toLocaleString('fr-FR')}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput value={message} onChangeText={(t) => setMessage(t.slice(0, 250))} multiline placeholder="Message au vendeur (facultatif)"
              placeholderTextColor={theme.txt3}
              style={{ backgroundColor: theme.card2, borderWidth: 1, borderColor: theme.bd, borderRadius: 12, padding: 12, minHeight: 70, marginTop: 14, color: theme.txt }} />
            <Text style={{ color: theme.txt3, fontSize: 11, marginTop: 4 }}>Les chiffres sont masqués pour le vendeur. {message.length}/250</Text>
            <TouchableOpacity disabled={!valide || !!action}
              onPress={() => lancer('envoyer', async () => { await api.post(`/offres-directes/ventes/${enchereId}`, { montant, message }); setFenetre(false); setSaisie(''); setMessage(''); })}
              style={{ marginTop: 14, borderRadius: 999, paddingVertical: 15, alignItems: 'center', backgroundColor: theme.action, opacity: valide ? 1 : 0.4 }}>
              {action === 'envoyer' ? <ActivityIndicator color="#FFFFFF" /> : <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>{valide ? `Envoyer mon offre de ${fcfa(montant)}` : 'Envoyer mon offre'}</Text>}
            </TouchableOpacity>
            <Text style={{ color: theme.txt2, fontSize: 12, marginTop: 10, lineHeight: 18 }}>Ton offre t'engage à acheter si le vendeur l'accepte. Il a 48 h pour répondre, et la vente s'arrête dès qu'il accepte.</Text>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

// Vendeur : offres reçues, à accepter, refuser ou contrer
export function OffresRecues({ enchereId, onVendu }) {
  const { theme } = useTheme();
  const [offres, setOffres] = useState([]);
  const [contre, setContre] = useState({});
  const [action, setAction] = useState('');

  const charger = useCallback(async () => {
    try { setOffres((await api.get(`/offres-directes/ventes/${enchereId}`)).offres || []); } catch { /* rien */ }
  }, [enchereId]);
  useEffect(() => { charger(); const t = setInterval(charger, 30000); return () => clearInterval(t); }, [charger]);

  const lancer = async (cle, fn) => {
    setAction(cle);
    try { await fn(); await charger(); } catch (e) { Alert.alert('Offre', e.message); } finally { setAction(''); }
  };

  if (!offres.length) return null;
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={{ fontWeight: '800', color: theme.txt }}>Offres reçues ({offres.length})</Text>
      {offres.map((o) => (
        <View key={o.id} style={{ backgroundColor: theme.card2, borderRadius: 12, padding: 12, marginTop: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '800', color: theme.txt }}>{fcfa(o.montant)}</Text>
            <Text style={{ color: theme.txt2, fontSize: 12 }}>{o.acheteur?.prenom} {o.acheteur?.nom}</Text>
          </View>
          {o.message ? <Text style={{ color: theme.txt2, fontStyle: 'italic', marginTop: 4 }}>« {o.message} »</Text> : null}
          {o.statut === 'contre_offre' ? (
            <Text style={{ color: theme.txt2, fontSize: 12, marginTop: 6 }}>Contre-offre de {fcfa(o.contre_montant)} envoyée, réponse avant le {heure(o.expire_le)}</Text>
          ) : (
            <>
              <Text style={{ color: theme.txt3, fontSize: 12, marginTop: 4 }}>À traiter avant le {heure(o.expire_le)}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity disabled={!!action}
                  onPress={() => Alert.alert('Accepter', `Vendre à ${fcfa(o.montant)} ? La vente s'arrête pour tout le monde.`, [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Vendre', onPress: () => lancer(o.id + 'a', async () => { await api.post(`/offres-directes/${o.id}/accepter`); onVendu(); }) },
                  ])}
                  style={{ backgroundColor: theme.action, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14 }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Accepter</Text>
                </TouchableOpacity>
                <TouchableOpacity disabled={!!action} onPress={() => lancer(o.id + 'r', () => api.post(`/offres-directes/${o.id}/refuser`))}
                  style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.bd, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14 }}>
                  <Text style={{ color: theme.txt, fontWeight: '800' }}>Refuser</Text>
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TextInput value={contre[o.id] ? Number(contre[o.id]).toLocaleString('fr-FR') : ''} onChangeText={(t) => setContre((c) => ({ ...c, [o.id]: chiffres(t) }))}
                  keyboardType="number-pad" placeholder="Contre-offre" placeholderTextColor={theme.txt3}
                  style={{ flex: 1, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.bd, borderRadius: 10, paddingHorizontal: 10, color: theme.txt }} />
                <TouchableOpacity disabled={!!action || !contre[o.id]}
                  onPress={() => lancer(o.id + 'c', () => api.post(`/offres-directes/${o.id}/contre-offre`, { montant: contre[o.id] }))}
                  style={{ backgroundColor: theme.action, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 14, opacity: contre[o.id] ? 1 : 0.4 }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Proposer</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      ))}
    </View>
  );
}
