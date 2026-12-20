import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AppState } from 'react-native';
import api from '../services/api';

// Réglages du site choisis par un admin (ex. afficher ou masquer les ventes)
const ParametresContext = createContext({ ventesActives: false, pret: false, recharger: () => {} });

export const ParametresProvider = ({ children }) => {
  const [ventesActives, setVentesActives] = useState(false);
  const [pret, setPret] = useState(false);

  const recharger = useCallback(async () => {
    try {
      const res = await api.get('/parametres');
      setVentesActives(res?.parametres?.ventes_actives === true);
    } catch { /* en cas d'erreur, les ventes restent masquées */ }
    finally { setPret(true); }
  }, []);

  useEffect(() => {
    recharger();
    // Relit le réglage quand l'app revient au premier plan
    const abonnement = AppState.addEventListener('change', (etat) => { if (etat === 'active') recharger(); });
    return () => abonnement.remove();
  }, [recharger]);

  return (
    <ParametresContext.Provider value={{ ventesActives, pret, recharger }}>
      {children}
    </ParametresContext.Provider>
  );
};

export const useParametres = () => useContext(ParametresContext);
