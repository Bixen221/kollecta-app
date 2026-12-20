import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

// Icônes de l'app (remplacent les anciens emojis). `nom` est un nom simple en français.
const NOMS = {
  cadeau: 'gift-outline', vente: 'pricetag-outline', repas: 'fast-food-outline', objet: 'cube-outline',
  message: 'chatbubble-ellipses-outline', cloche: 'notifications-outline', recherche: 'search',
  urgent: 'alert-circle', attente: 'hourglass-outline', chrono: 'timer-outline', photo: 'camera-outline',
  telephone: 'phone-portrait-outline', valide: 'checkmark-circle-outline', fete: 'sparkles-outline',
  annule: 'close-circle-outline', trophee: 'trophy-outline', etoile: 'star', pousse: 'leaf-outline',
  lune: 'moon-outline', soleil: 'sunny-outline', oeil: 'eye-outline', oeilBarre: 'eye-off-outline',
  cadenas: 'lock-closed-outline', bouclier: 'shield-checkmark-outline', document: 'document-text-outline',
  corbeille: 'trash-outline', crayon: 'create-outline', reglages: 'settings-outline', lieu: 'location-outline',
  direct: 'radio-button-on', offres: 'people-outline', image: 'image-outline', lien: 'link-outline',
  eclair: 'flash-outline', outils: 'construct-outline', whatsapp: 'logo-whatsapp', email: 'mail-outline',
};

export default function Icone({ nom, size = 18, color, style }) {
  const { theme } = useTheme();
  return <Ionicons name={NOMS[nom] || 'ellipse-outline'} size={size} color={color || theme.txt2} style={style} />;
}
