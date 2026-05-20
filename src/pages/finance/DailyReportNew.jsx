import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ChevronLeft, Loader2 } from 'lucide-react';
import DailyReportForm from './DailyReportForm';

export default function DailyReportNew() {
  const navigate = useNavigate();
  const [dossiers, setDossiers] = useState([]);
  const [selectedDossier, setSelectedDossier] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDossiers = async () => {
      try {
        const list = await base44.entities.FinanceDossier.list('-created_date', 100);
        const actifs = (list || []).filter(d => d.statut === 'actif').sort((a, b) => 
          (a.titre || a.projet_nom || '').localeCompare(b.titre || b.projet_nom || '', 'fr')
        );
        setDossiers(actifs);
        if (actifs.length > 0) {
          setSelectedDossier(actifs[0].id);
        }
      } catch (err) {
        console.error('[DailyReportNew]', err);
      } finally {
        setLoading(false);
      }
    };
    loadDossiers();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (dossiers.length === 0) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-2 mb-6">
          <button onClick={() => navigate('/finance')} className="p-2 rounded-lg hover:bg-muted">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold text-foreground">Nouveau rapport journalier</h1>
        </div>
        <div className="bg-card rounded-xl border border-border p-8 text-center">
          <p className="text-muted-foreground">Aucun dossier actif trouvé. Créez d'abord un dossier dans le dashboard.</p>
        </div>
      </div>
    );
  }

  const dossier = dossiers.find(d => d.id === selectedDossier);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/finance')} className="p-2 rounded-lg hover:bg-muted">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Nouveau rapport journalier</h1>
            <p className="text-xs text-muted-foreground">Créer un rapport pour un dossier projet</p>
          </div>
        </div>
      </div>

      {/* Sélection dossier */}
      <div className="bg-card rounded-xl border border-border p-4">
        <label className="block text-xs font-medium text-muted-foreground mb-2">Dossier *</label>
        <select
          value={selectedDossier}
          onChange={e => setSelectedDossier(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          {dossiers.map(d => (
            <option key={d.id} value={d.id}>
              {d.numero ? `${d.numero} — ${d.titre || d.projet_nom}` : (d.titre || d.projet_nom)}
            </option>
          ))}
        </select>
        {dossier && (
          <p className="text-xs text-muted-foreground mt-2">
            Projet: <strong>{dossier.numero_projet}</strong> · {dossier.titre}
          </p>
        )}
      </div>

      {/* Formulaire */}
      {dossier && selectedDossier && (
        <DailyReportForm
          dossierId={selectedDossier}
          dossier={dossier}
          onClose={() => navigate('/finance')}
          onSaved={(savedReport) => {
            if (savedReport?.id && dossier?.id) {
              navigate('/finance/' + dossier.id + '/rapport/' + savedReport.id);
            } else {
              navigate('/finance');
            }
          }}
        />
      )}
    </div>
  );
}