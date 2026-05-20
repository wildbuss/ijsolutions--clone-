import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

export function useProjects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.entities.Projet.list('-created_date', 500)
      .then(list => {
        const sorted = (list || []).sort((a, b) =>
          (a.display_name || '').localeCompare(b.display_name || '')
        );
        setProjects(sorted);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return { projects, loading };
}