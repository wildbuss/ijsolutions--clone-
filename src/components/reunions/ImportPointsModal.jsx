import { useState, useEffect } from 'react';
import { stripHtml } from '@/lib/utils';
import { X, Download, RefreshCw } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

export default function ImportPointsModal({ projetId, currentReunionId, onImport, onClose }) {
  const [reunions, setReunions] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [points, setPoints] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.entities.Reunion.filter({ projet_id: projetId }, '-date_heure').then(all => {
      setReunions(all.filter(r => r.id !== currentReunionId));
      setLoading(false);
    });
  }, [projetId]);

  useEffect(() => {
    if (!selectedId) { setPoints([]); setSelected([]); return; }
    const r = reunions.find(r => r.id === selectedId);
    const reportes = (r?.points || []).filter(p => p.statut_point === 'Reporté');
    setPoints(reportes);
    setSelected(reportes.map((_, i) => i));
  }, [selectedId]);

  const toggle = (i) => setSelected(s => s.includes(i) ? s.filter(x => x !== i) : [...s, i]);

  const handleImport = () => {
    const toImport = selected.map(i => ({
      ...points[i],
      statut_point: 'Nouveau',
      provenance: `Importé de ${reunions.find(r => r.id === selectedId)?.numero || 'réunion précédente'}`,
    }));
    onImport(toImport);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-foreground">Importer les points reportés</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Réunion source</label>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><RefreshCw className="w-4 h-4 animate-spin" /> Chargement…</div>
            ) : (
              <select value={selectedId} onChange={e => setSelectedId(e.target.value)} className={inputCls}>
                <option value="">Sélectionner une réunion…</option>
                {reunions.map(r => (
                  <option key={r.id} value={r.id}>{r.titre} {r.numero ? `(${r.numero})` : ''}</option>
                ))}
              </select>
            )}
          </div>

          {points.length === 0 && selectedId && (
            <p className="text-sm text-muted-foreground text-center py-4">Aucun point « Reporté » dans cette réunion.</p>
          )}

          {points.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">{selected.length} / {points.length} sélectionné(s)</span>
                <button type="button" onClick={() => setSelected(points.map((_, i) => i))} className="text-xs text-primary hover:underline">Tout sélectionner</button>
              </div>
              {points.map((pt, i) => (
                <label key={i} className="flex items-start gap-3 p-3 rounded-lg border border-border cursor-pointer hover:bg-muted/30 transition-colors">
                  <input type="checkbox" checked={selected.includes(i)} onChange={() => toggle(i)} className="mt-0.5 rounded flex-shrink-0" />
                  <div>
                    <div className="text-sm font-medium text-foreground">{pt.titre || 'Sans titre'}</div>
                    {pt.responsable && <div className="text-xs text-muted-foreground">Resp. : {pt.responsable}</div>}
                    {pt.description && <div className="text-xs text-muted-foreground truncate">{stripHtml(pt.description.description)}</div>}
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-2 px-5 py-4 border-t border-border justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
          <button onClick={handleImport} disabled={selected.length === 0}
            className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium disabled:opacity-50">
            <Download className="w-4 h-4" />
            Importer ({selected.length})
          </button>
        </div>
      </div>
    </div>
  );
}