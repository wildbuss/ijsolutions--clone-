import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { queuedRequest } from '../lib/apiQueue';

function makeHook(entityName, filter = null) {
  return function () {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
      queuedRequest(() => base44.entities[entityName].list('nom', 500))
        .then(list => {
          const filtered = filter ? list.filter(filter) : list;
          setItems(filtered);
        })
        .catch(() => setItems([]))
        .finally(() => setLoading(false));
    }, []);

    return { items, loading };
  };
}

export const useUsers = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    queuedRequest(() => base44.entities.AzureUser.list('full_name', 500))
      .then(list => setItems((list || []).filter(u => u.email && u.email.includes('@'))))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);
  return { items, loading };
};

export const useProjects = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    queuedRequest(() => base44.entities.Projet.list('display_name', 500))
      .then(list => setItems((list || []).sort((a, b) => (a.display_name || '').localeCompare(b.display_name || ''))))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);
  return { items, loading };
};

export const useLieux = (projetId = null) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    const query = { actif: true };
    if (projetId) query.projet_id = projetId;
    queuedRequest(() => base44.entities.Lieu.filter(query, 'nom', 500))
      .then(list => {
        const sorted = [...list].sort((a, b) => {
          if (a.source === 'parametres' && b.source !== 'parametres') return -1;
          if (a.source !== 'parametres' && b.source === 'parametres') return 1;
          return (b.nb_usages || 0) - (a.nb_usages || 0);
        });
        setItems(sorted);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [projetId]);

  const addLieu = async (nom, currentUser) => {
    const existing = items.find(i => i.nom.toLowerCase() === nom.toLowerCase());
    if (existing) return existing.nom;
    const created = await base44.entities.Lieu.create({
      nom,
      source: 'formulaire',
      cree_par: currentUser?.full_name || currentUser?.email || '',
      cree_le: new Date().toISOString().slice(0, 10),
      nb_usages: 1,
      actif: true,
      ...(projetId ? { projet_id: projetId } : {}),
    });
    setItems(prev => [...prev, created]);
    return nom;
  };

  return { items, loading, reload: load, addLieu };
};

export const useMateriaux = makeHook('Materiau', m => m.actif !== false);
export const useEquipements = makeHook('Equipement', e => e.actif !== false);
export const useMetiers = makeHook('Metier', m => m.actif !== false);
export const usePrimes = makeHook('Prime', p => p.actif !== false);
export const useTypesTemps = makeHook('TypeTemps', t => t.actif !== false);
export const useTypeInspection = makeHook('TypeInspection', t => t.actif !== false);
export const useTypeObservation = makeHook('TypeObservation', t => t.actif !== false);
export const useTypeIncident = makeHook('TypeIncident', t => t.actif !== false);
export const useTypeODCP = makeHook('TypeODCP', t => t.actif !== false);

export const useUserSettings = (userId) => {
  const [settings, setSettings] = useState({ push_notifications: true, alertes_notifications: true });
  const [loading, setLoading] = useState(true);
  const [settingsId, setSettingsId] = useState(null);

  useEffect(() => {
    if (!userId) { setLoading(false); return; }
    queuedRequest(() => base44.entities.UserSettings.filter({ user_id: userId }))
      .then(list => {
        if (list[0]) {
          setSettings(list[0]);
          setSettingsId(list[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId]);

  const save = async (newSettings) => {
    const data = { ...newSettings, user_id: userId, updated_le: new Date().toISOString() };
    if (settingsId) {
      await base44.entities.UserSettings.update(settingsId, data);
    } else {
      const created = await base44.entities.UserSettings.create(data);
      setSettingsId(created.id);
    }
    setSettings(data);
  };

  return { settings, loading, save };
};