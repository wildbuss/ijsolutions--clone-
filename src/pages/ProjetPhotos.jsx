import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ArrowLeft, Calendar } from 'lucide-react';
import PhotoGallery from '../components/galerie/PhotoGallery';
import { notify } from '../lib/useNotifications';

export default function ProjetPhotos() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [projet, setProjet] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProjet();
  }, [id]);

  const loadProjet = async () => {
    setLoading(true);
    try {
      const p = await base44.entities.Projet.filter({ id }).catch(() => []);
      if (p && p.length > 0) {
        setProjet(p[0]);
      } else {
        notify('Projet non trouvé', 'error');
        navigate(-1);
      }
    } catch (e) {
      console.error('[loadProjet]', e);
      notify('Erreur lors du chargement du projet', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-6 text-center text-muted-foreground">Chargement...</div>;
  if (!projet) return null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-border bg-background/80 backdrop-blur-sm flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Galerie photos</h1>
            <p className="text-xs text-muted-foreground">{projet.display_name || projet.nom}</p>
          </div>
        </div>
        <Link
          to={`/projets/${id}/calendrier`}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-100 border border-orange-300 hover:bg-orange-200 transition-colors text-sm font-medium text-orange-700"
        >
          <Calendar className="w-4 h-4" />
          <span className="hidden sm:inline">Calendrier</span>
        </Link>
      </div>

      {/* Galerie */}
      <div className="flex-1 overflow-y-auto p-6">
        <PhotoGallery projetId={projet.id} projetNom={projet.display_name || projet.nom} />
      </div>
    </div>
  );
}