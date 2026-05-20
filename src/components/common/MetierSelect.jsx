import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

/**
 * MetierSelect — dropdown peuplé depuis l'entité Metier
 * Props: value (id), onChange(id, nom)
 */
export default function MetierSelect({ value, onChange, placeholder = '— Sélectionner un métier —' }) {
  const [metiers, setMetiers] = useState([]);

  useEffect(() => {
    base44.entities.Metier.list('nom', 200)
      .then(data => setMetiers(data.filter(m => m.actif !== false)))
      .catch(() => setMetiers([]));
  }, []);

  const handleChange = (e) => {
    const id = e.target.value;
    const metier = metiers.find(m => m.id === id);
    onChange(id, metier?.nom || '');
  };

  return (
    <select value={value || ''} onChange={handleChange} className={inputCls}>
      <option value="">{placeholder}</option>
      {metiers.map(m => (
        <option key={m.id} value={m.id}>{m.nom}</option>
      ))}
    </select>
  );
}