import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Modal, TextInput, Animated,
  KeyboardAvoidingView, Platform
} from 'react-native';
import { io } from 'socket.io-client';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import * as SecureStore from 'expo-secure-store';
import ImageViewer from '../../components/ImageViewer';
import Icone from '../../components/Icone';
import PaiementVente from '../../components/PaiementVente';
import OffreDirecte, { OffresRecues, pasPour } from '../../components/OffreDirecte';

const API_URL = 'https://kollecta-backend.onrender.com';

const getTempsRestant = (fin_le) => {
  const diff = new Date(fin_le) - new Date();
  if (diff <= 0) return { texte: 'Terminée', urgent: false };
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  if (h >= 24) return { texte: Math.floor(h/24)+' j '+(h%24)+' h', urgent: false };
  if (h >= 1) return { texte: h+' h '+String(m).padStart(2,'0')+' min', urgent: false };
  return { texte: m+' min '+String(s).padStart(2,'0')+' s', urgent: true };
};

export default function DetailEnchereScreen({ route, navigation }) {
  const { enchereId } = route.params;
  const { user }      = useAuth();
  const { theme }     = useTheme();
  const [enchere,   setEnchere]   = useState(null);
  const [offres,    setOffres]    = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [montant,   setMontant]   = useState('');
  const [placing,   setPlacing]   = useState(false);
  const [temps,     setTemps]     = useState(null);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    charger();
    connecterSocket();
    return () => { if (socketRef.current) socketRef.current.disconnect(); };
  }, []);

  useEffect(() => {
    if (!enchere) return;
    const interval = setInterval(() => setTemps(getTempsRestant(enchere.fin_le)), 1000);
    return () => clearInterval(interval);
  }, [enchere]);

  const animerPulse = () => {
    Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.05, duration: 200, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1,    duration: 200, useNativeDriver: true }),
    ]).start();
  };

  const charger = async () => {
    try {
      const res = await api.get('/encheres/'+enchereId);
      setEnchere(res.enchere);
      setOffres(res.offres || []);
      setTemps(getTempsRestant(res.enchere.fin_le));
    } catch (err) {
      Alert.alert('Erreur', err.message);
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const connecterSocket = async () => {
    try {
      const token = await SecureStore.getItemAsync('token');
      const socket = io(API_URL, { auth: { token }, transports: ['websocket'] });
      socket.on('connect', () => { setConnected(true); socket.emit('rejoindre_enchere', enchereId); });
      socket.on('disconnect', () => setConnected(false));
      socket.on('nouvelle_offre', (data) => {
        setEnchere(prev => ({ ...prev, offre_actuelle: data.montant, meilleur_offrant_id: data.offreur.id, nb_offres: (prev.nb_offres || 0) + 1 }));
        setOffres(prev => [{ ...data, nom: data.offreur.nom, prenom: data.offreur.prenom }, ...prev]);
        animerPulse();
      });
      socket.on('vente_terminee', () => charger());
      socket.on('erreur_offre', (data) => { Alert.alert('Erreur', data.message); setPlacing(false); });
      socketRef.current = socket;
    } catch (err) { console.error('Socket error:', err); }
  };

  const handlePlacerOffre = async () => {
    const montantNum = parseInt(montant);
    if (!montantNum || montantNum <= enchere.offre_actuelle) {
      return Alert.alert('Offre trop basse', "Ton offre doit dépasser "+Number(enchere.offre_actuelle||0).toLocaleString('fr-FR')+" FCFA.");
    }
    setPlacing(true);
    try {
      if (socketRef.current?.connected) {
        socketRef.current.emit('placer_offre', { enchere_id: enchereId, montant: montantNum });
        setShowModal(false); setMontant(''); setPlacing(false);
      } else {
        await api.post('/encheres/'+enchereId+'/offrir', { montant: montantNum });
        setShowModal(false); setMontant(''); charger();
      }
    } catch (err) { Alert.alert('Erreur', err.message); }
    finally { setPlacing(false); }
  };

  if (loading) return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.bg }}>
      <ActivityIndicator size="large" color={theme.or} />
    </View>
  );

  const estVendeur = enchere?.vendeur_id === user?.id;
  const estEnCours = enchere?.statut === 'en_cours';
  const estGagnant = enchere?.meilleur_offrant_id === user?.id;
  const estTerminee = enchere?.statut === 'termine' || new Date(enchere?.fin_le) <= new Date();

  const handleContacter = async () => {
    try {
      const res = await api.post('/messages/demarrer', { entite_type: 'enchere', entite_id: enchereId });
      navigation.navigate('Conversation', { conversationId: res.conversation.id });
    } catch (err) {
      Alert.alert('Erreur', err.message);
    }
  };
  const photos   = enchere?.photos?.filter(Boolean) || [];
  const nbOffres = Number(enchere?.nb_offres || 0);
  const prix     = Number(enchere?.offre_actuelle || enchere?.prix_depart || 0);
  const fcfa     = (n) => Number(n || 0).toLocaleString('fr-FR') + ' FCFA';
  const libellePrix = estTerminee ? (nbOffres ? 'Vendu à' : 'Prix de départ') : (nbOffres ? 'Offre actuelle' : 'Prix de départ');
  const dateFin  = enchere?.fin_le ? new Date(enchere.fin_le).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
  const urgent   = estEnCours && !estTerminee && temps?.urgent;
  const ajouter  = (pas) => setMontant(String(Math.max(Number(montant) || 0, prix) + pas));
  const carte    = { backgroundColor: theme.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: theme.bd, marginBottom: 14 };
  const tuile    = { flex: 1, backgroundColor: theme.card2, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 };
  const petitTitre = { fontSize: 12, fontWeight: '600', color: theme.txt2 };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        {/* BARRE DU HAUT : retour et statut */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 50, paddingBottom: 8 }}>
          <TouchableOpacity accessibilityLabel="Retour" onPress={() => navigation.goBack()} style={{ paddingVertical: 6, paddingRight: 12 }}>
            <Text style={{ color: theme.txt2, fontSize: 14, fontWeight: '700' }}>← Retour</Text>
          </TouchableOpacity>
          <View style={{ backgroundColor: estEnCours && !estTerminee ? theme.bord : theme.card2, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 }}>
            <Text style={{ color: estEnCours && !estTerminee ? 'white' : theme.txt2, fontSize: 12, fontWeight: '700' }}>
              {estEnCours && !estTerminee ? 'En direct' : estTerminee ? 'Terminée' : 'À venir'}
            </Text>
          </View>
        </View>

        <View style={{ paddingHorizontal: 16 }}>
          {/* TITRE */}
          <Text style={{ fontSize: 22, fontWeight: '800', color: theme.txt }}>{enchere?.titre}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 6, marginBottom: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icone nom="lieu" size={14} />
              <Text style={{ fontSize: 13, color: theme.txt2 }}>{enchere?.quartier}, {enchere?.ville}</Text>
            </View>
            {enchere?.numero ? <Text style={{ fontSize: 12, color: theme.txt3 }}>Réf. {String(enchere.numero).padStart(5, '0')}</Text> : null}
          </View>

          {/* PHOTO */}
          <View style={{ height: 280, borderRadius: 18, overflow: 'hidden', marginBottom: 14 }}>
            <ImageViewer photos={photos} style={{ width: '100%', height: '100%', backgroundColor: theme.card2 }} defaultEmoji='objet' />
          </View>

          {/* DESCRIPTION (sous la photo) */}
          {enchere?.description ? (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: theme.txt, marginBottom: 6 }}>Description</Text>
              <Text style={{ fontSize: 14, color: theme.txt2, lineHeight: 21 }}>{enchere.description}</Text>
            </View>
          ) : null}

          {/* CARTE : PRIX, CHRONO, OFFRES */}
          <Animated.View style={[carte, { transform: [{ scale: pulseAnim }] }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={petitTitre}>{libellePrix}</Text>
                <Text style={{ fontSize: 30, fontWeight: '800', color: theme.bord, marginTop: 2 }}>{fcfa(prix)}</Text>
              </View>
              {estGagnant && nbOffres > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.orl, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 }}>
                  <Icone nom="trophee" size={14} color={theme.or} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.or }}>{estTerminee ? 'Gagné' : 'Vous menez'}</Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <View style={[tuile, urgent && { backgroundColor: theme.bordl }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Icone nom="chrono" size={14} />
                  <Text style={petitTitre}>{estEnCours && !estTerminee ? 'Se termine dans' : 'Fin'}</Text>
                </View>
                <Text style={{ fontSize: 17, fontWeight: '800', color: urgent ? theme.bord : theme.txt, marginTop: 2, fontVariant: ['tabular-nums'] }}>
                  {estEnCours && !estTerminee ? temps?.texte : 'Terminée'}
                </Text>
              </View>
              <View style={tuile}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Icone nom="offres" size={14} />
                  <Text style={petitTitre}>Offres</Text>
                </View>
                <Text style={{ fontSize: 17, fontWeight: '800', color: theme.txt, marginTop: 2 }}>{nbOffres} {nbOffres > 1 ? 'offres' : 'offre'}</Text>
              </View>
            </View>
            {estEnCours && !estTerminee && dateFin ? <Text style={{ fontSize: 12, color: theme.txt3, marginTop: 8 }}>Fin le {dateFin}</Text> : null}
            {estEnCours && !estTerminee && enchere?.prix_immediat && prix < enchere.prix_immediat ? (
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.txt, marginTop: 6 }}>Achat immédiat : {fcfa(enchere.prix_immediat)}</Text>
            ) : null}
            {estVendeur && !estTerminee && (
              <Text style={{ fontSize: 13, color: theme.txt2, marginTop: 12, textAlign: 'center' }}>C'est ta vente : tu verras les offres arriver ici.</Text>
            )}
            {estVendeur && estEnCours && !estTerminee && enchere?.prix_immediat ? <OffresRecues enchereId={enchereId} onVendu={charger} /> : null}
            {!estVendeur && estEnCours && !estTerminee && user ? (
              <OffreDirecte enchereId={enchereId} prixImmediat={enchere?.prix_immediat} offreActuelle={prix} onAchat={charger} />
            ) : null}
            {estTerminee && nbOffres > 0 && user ? (
              <PaiementVente enchereId={enchereId} role={estVendeur ? 'vendeur' : 'acheteur'} montant={prix} gagnant={estGagnant} />
            ) : null}
          </Animated.View>

          {/* VENDEUR */}
          <TouchableOpacity
            style={[carte, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}
            onPress={() => navigation.navigate('ProfilPublic', { userId: enchere?.vendeur_id, nom: enchere?.nom, prenom: enchere?.prenom })}
          >
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: theme.or, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: 'white' }}>{enchere?.prenom?.[0]}{enchere?.nom?.[0]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={petitTitre}>Vendu par</Text>
              <Text style={{ fontSize: 15, fontWeight: '700', color: theme.txt }} numberOfLines={1}>{enchere?.prenom} {enchere?.nom}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <Icone nom="etoile" size={12} color={theme.or} />
                <Text style={{ fontSize: 12, color: theme.txt2 }}>{Number(enchere?.note_moyenne) > 0 ? Number(enchere.note_moyenne).toFixed(1) : 'Pas encore noté'}</Text>
              </View>
            </View>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.bord }}>Profil ›</Text>
          </TouchableOpacity>

          {/* HISTORIQUE */}
          <Text style={{ fontSize: 16, fontWeight: '800', color: theme.txt, marginBottom: 10 }}>Historique des offres</Text>
          {offres.length === 0
            ? <Text style={{ fontSize: 13, color: theme.txt2 }}>{estEnCours && !estTerminee ? 'Aucune offre pour l’instant. Fais la première !' : 'Aucune offre.'}</Text>
            : offres.map((o, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, marginBottom: 6, backgroundColor: i === 0 ? theme.orl : theme.card }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: theme.card2, justifyContent: 'center', alignItems: 'center' }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: theme.or }}>{o.prenom?.[0]}{o.nom?.[0]}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: theme.txt }}>{o.prenom} {o.nom?.[0]}.</Text>
                  <Text style={{ fontSize: 11, color: theme.txt2 }}>{new Date(o.cree_le).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '700', color: i === 0 ? theme.bord : theme.txt2 }}>{fcfa(o.montant)}</Text>
              </View>
            ))
          }
        </View>
      </ScrollView>

      {/* BARRE DU BAS : gagnant */}
      {!estVendeur && estTerminee && estGagnant && (
        <View style={{ padding: 16, paddingBottom: 32, backgroundColor: theme.bg, borderTopWidth: 1, borderTopColor: theme.bd }}>
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.action, borderRadius: 14, padding: 16 }}
            onPress={handleContacter}
          >
            <Icone nom="message" size={18} color="white" />
            <Text style={{ fontSize: 16, fontWeight: '800', color: 'white' }}>Contacter le vendeur</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* BARRE DU BAS : faire une offre (prix rappelé à gauche) */}
      {!estVendeur && estEnCours && !estTerminee && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, paddingBottom: 32, backgroundColor: theme.card, borderTopWidth: 1, borderTopColor: theme.bd }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 11, color: theme.txt2, fontWeight: '600' }}>{libellePrix}</Text>
            <Text style={{ fontSize: 17, fontWeight: '800', color: theme.bord }} numberOfLines={1}>{fcfa(prix)}</Text>
          </View>
          <TouchableOpacity
            style={{ flex: 1.3, backgroundColor: theme.action, borderRadius: 14, paddingVertical: 15, alignItems: 'center' }}
            onPress={() => { setMontant(String(prix + pasPour(prix))); setShowModal(true); }}
          >
            <Text style={{ fontSize: 16, fontWeight: '800', color: 'white' }}>Faire une offre</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* MODAL OFFRE */}
      <Modal visible={showModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setShowModal(false)} />
          <View style={{ backgroundColor: theme.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 }}>
            <View style={{ width: 36, height: 4, backgroundColor: theme.bd, borderRadius: 2, alignSelf: 'center', marginBottom: 16 }} />
            <Text style={{ fontSize: 18, fontWeight: '800', color: theme.txt, marginBottom: 4 }}>Ton offre</Text>
            <Text style={{ fontSize: 13, color: theme.txt2, marginBottom: 14 }}>
              {libellePrix} : <Text style={{ color: theme.bord, fontWeight: '700' }}>{fcfa(prix)}</Text> · minimum {fcfa(prix + 1)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.bd, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 10 }}>
              <TextInput
                style={{ flex: 1, fontSize: 22, fontWeight: '800', color: theme.txt }}
                value={montant}
                onChangeText={setMontant}
                keyboardType="number-pad"
                placeholder="Montant"
                placeholderTextColor={theme.txt3}
                autoFocus
              />
              <Text style={{ fontSize: 14, color: theme.txt2, fontWeight: '600' }}>FCFA</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
              {[1, 2, 5].map((n) => pasPour(prix) * n).map((pas) => (
                <TouchableOpacity key={pas} onPress={() => ajouter(pas)} style={{ backgroundColor: theme.card2, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: theme.txt }}>+ {pas.toLocaleString('fr-FR')}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={{ fontSize: 12, color: theme.txt2, marginBottom: 12, lineHeight: 18 }}>Ton offre t'engage à acheter si tu gagnes. Tu ne paies qu'à la fin de la vente, et ton argent reste bloqué jusqu'à la remise de l'objet.</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={{ flex: 1, backgroundColor: theme.card2, borderRadius: 12, padding: 14, alignItems: 'center' }} onPress={() => setShowModal(false)}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.txt2 }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flex: 2, backgroundColor: theme.action, borderRadius: 12, padding: 14, alignItems: 'center' }} onPress={handlePlacerOffre} disabled={placing}>
                {placing ? <ActivityIndicator color="white" /> : <Text style={{ fontSize: 14, fontWeight: '700', color: 'white' }}>{parseInt(montant) ? `Offrir ${fcfa(parseInt(montant))}` : 'Faire une offre'}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
