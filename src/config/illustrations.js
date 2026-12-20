// Images d'illustration (scènes du quotidien sénégalais), identiques à celles du site
export const ILLUSTRATIONS_ACCUEIL = [
  { source: require('../../assets/illustrations/repas.jpg'), alt: 'Thiéboudienne en assiette et en barquettes' },
  { source: require('../../assets/illustrations/bebe.jpg'), alt: 'Robes en wax et chaussures de bébé' },
  { source: require('../../assets/illustrations/denrees.jpg'), alt: 'Riz, huile, sucre, oignons et lait en poudre' },
];

const REPAS = require('../../assets/illustrations/repas.jpg');
const OBJETS = require('../../assets/illustrations/objets.jpg');

// Image affichée quand un don n'a pas de photo
export const imageParDefaut = (type) => (type === 'nourriture' ? REPAS : OBJETS);
