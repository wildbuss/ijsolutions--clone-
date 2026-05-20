import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

/**
 * Sélecteur d'utilisateur basé sur l'entité AzureUser (synchronisée depuis Azure AD).
 * Props: value, onChange, placeholder, readOnly
 */
export default function UserSelect({ value, onChange, placeholder = '— Sélectionner —', readOnly = false }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.entities.AzureUser.list('full_name', 500)
      .then(list => {
        const filtered = (list || []).filter(u => u.email && u.email.includes('@'));
        setUsers(filtered);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (readOnly) {
    return (
      <input
        value={value || ''}
        readOnly
        className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-muted text-muted-foreground cursor-not-allowed"
      />
    );
  }

  return (
    <select
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
    >
      <option value="">{loading ? 'Chargement…' : placeholder}</option>
      {users.map((u) => (
        <option key={u.id} value={u.full_name || u.email}>
          {u.full_name || u.email}
          {u.job_title ? ` — ${u.job_title}` : ''}
        </option>
      ))}
    </select>
  );
}