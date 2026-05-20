import { useState, useEffect } from 'react';
import { stripHtmlTags } from '@/lib/htmlUtils';
import { base44 } from '@/api/base44Client';
import { getOrGeneratePdfUrl } from '../lib/pdfViewHelper';
import { useNavigate } from 'react-router-dom';
import { X, Search, FileText } from 'lucide-react';
import { InAppPdfViewer } from './pdf/InAppPdfViewer';
import { CardIconBar } from './pdf/CardIconBar';

const MODULE_COLORS = {
  Livrable:    'bg-blue-100 text-blue-700',
  Observation: 'bg-yellow-100 text-yellow-700',
  Incident:    'bg-red-100 text-red-700',
  Inspection:  'bg-orange-100 text-orange-700',
  Reunion:     'bg-purple-100 text-purple-700',
  BonTravail:  'bg-orange-100 text-orange-700',
  ODCP:        'bg-green-100 text-green-700',
};

const MODULE_ROUTES = {
  Livrable:    '/livrables',
  Observation: '/observations',
  Incident:    '/incidents',
  Inspection:  '/inspections',
  Reunion:     '/reunions',
  BonTravail:  '/bt',
  ODCP:        '/odcp',
};

const ENTITY_MAP = {
  Livrable:    'Livrable',
  Observation: 'Observation',
  Incident:    'Incident',
  Inspection:  'Inspection',
  Reunion:     'Reunion',
  BonTravail:  'BonTravail',
  ODCP:        'ODCP',
};

const MODULE_LABELS = { BonTravail: 'BT' };

function normalize(record, module) {
  return {
    ...record,                                          // ← garder TOUS les champs (pdf_url, is_locked, etc.)
    _module: module,
    numero:  record.numero || record.revision || '—',
    titre:   stripHtmlTags(record.titre || record.title || 'Sans titre'),
  };
}


const DRAWER_ENTITY_MAP = {
  Livrable:    () => base44.entities.Livrable,
  Observation: () => base44.entities.Observation,
  Incident:    () => base44.entities.Incident,
  Inspection:  () => base44.entities.Inspection,
  Reunion:     () => base44.entities.Reunion,
  BonTravail:  () => base44.entities.BonTravail,
  ODCP:        () => base44.entities.ODCP,
};

// fetchPdfUrl → remplacé par getOrGeneratePdfUrl (lib/pdfViewHelper)

export default function DocumentDrawer({ isOpen, onClose }) {
  const navigate   = useNavigate();
  const [docs,         setDocs]        = useState([]);
  const [loading,      setLoading]     = useState(false);
  const [search,       setSearch]      = useState('');
  const [filterModule, setFilterModule] = useState('Tous');
  const [pdfViewer,    setPdfViewer]   = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [livrables, observations, incidents, inspections, reunions, bts, odcps] = await Promise.all([
        base44.entities.Livrable.filter({},    '-created_date', 500).catch(() => []),
        base44.entities.Observation.filter({}, '-created_date', 500).catch(() => []),
        base44.entities.Incident.filter({},    '-created_date', 500).catch(() => []),
        base44.entities.Inspection.filter({},  '-created_date', 500).catch(() => []),
        base44.entities.Reunion.filter({},     '-created_date', 500).catch(() => []),
        base44.entities.BonTravail.filter({},  '-created_date', 500).catch(() => []),
        base44.entities.ODCP.filter({},        '-created_date', 500).catch(() => []),
      ]);
      const allDocs = [
        ...livrables.map(r    => normalize(r, 'Livrable')),
        ...observations.map(r => normalize(r, 'Observation')),
        ...incidents.map(r    => normalize(r, 'Incident')),
        ...inspections.map(r  => normalize(r, 'Inspection')),
        ...reunions.map(r     => normalize(r, 'Reunion')),
        ...bts.map(r          => normalize(r, 'BonTravail')),
        ...odcps.map(r        => normalize(r, 'ODCP')),
      ]
        .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
      setDocs(allDocs);
    } catch (err) {
      console.error('Erreur chargement docs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (isOpen) load(); }, [isOpen]);

  const filtered = docs.filter(d => {
    if (filterModule !== 'Tous' && d._module !== filterModule) return false;
    if (search) {
      const q = search.toLowerCase();
      return d.titre.toLowerCase().includes(q) ||
             d.numero.toLowerCase().includes(q) ||
             (d.projet_nom || '').toLowerCase().includes(q);
    }
    return true;
  });

  const MODULES = ['Tous', 'Livrable', 'Observation', 'Incident', 'Inspection', 'Reunion', 'BonTravail', 'ODCP'];

  return (
    <>
      {pdfViewer && (
        <InAppPdfViewer
          url={pdfViewer.url}
          item={pdfViewer.item}
          onClose={() => setPdfViewer(null)}
        />
      )}

      {isOpen && (
        <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} aria-hidden="true" />
      )}

      <div className={`fixed top-0 right-0 h-screen w-full sm:w-[520px] bg-card z-50 flex flex-col transition-transform duration-300 ease-out shadow-2xl
          ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">Documents</h2>
              <p className="text-xs text-muted-foreground">{filtered.length} document{filtered.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Recherche + filtres */}
        <div className="px-4 py-3 border-b border-border flex-shrink-0 space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Rechercher par titre, numéro, projet…"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MODULES.map(mod => (
              <button key={mod} type="button" onClick={() => setFilterModule(mod)}
                className={`px-2.5 py-0.5 text-xs rounded-full font-medium transition-colors ${
                  filterModule === mod
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/70'}`}>
                {MODULE_LABELS[mod] || mod}
              </button>
            ))}
          </div>
        </div>

        {/* Liste */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-20 bg-muted rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-4">
              <FileText className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-sm">Aucun document trouvé</p>
            </div>
          ) : (
            <div className="p-3 space-y-2">
              {filtered.map(doc => (
                <div key={doc.id}
                  className="bg-background rounded-lg border border-border p-3 hover:border-primary/50 transition-colors">
                  <div className="flex items-start gap-3">
                    {/* Icône module */}
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 text-xs font-bold ${MODULE_COLORS[doc._module] || 'bg-muted text-muted-foreground'}`}>
                      {(MODULE_LABELS[doc._module] || doc._module || '').slice(0, 3)}
                    </div>
                    {/* Infos */}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground text-sm truncate">
                        {doc.numero}{doc.titre && doc.titre !== 'Sans titre' ? ` — ${doc.titre}` : ''}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{doc.projet_nom || '—'}</p>
                      <p className="text-xs text-muted-foreground">
                        {doc.created_date ? new Date(doc.created_date).toLocaleDateString('fr-CA') : ''}
                        {doc.is_locked ? ' · 🔒' : ''}
                      </p>
                    </div>
                    {/* CardIconBar — mêmes icônes que partout dans l'app */}
                    <div className="flex-shrink-0">
                      <CardIconBar
                        item={doc}
                        entityName={ENTITY_MAP[doc._module]}
                        onRefresh={load}
                        onView={async (i) => {
                          const url = await getOrGeneratePdfUrl(i._module, i.id, i.projet_id, i.projet_nom, i.pdf_url || i.pdfUrl || '');
                          if (url) setPdfViewer({ url, item: i });
                        }}
                        onEdit={(i) => {
                          // Naviguer vers la page du module
                          const route = MODULE_ROUTES[i._module];
                          if (route) { onClose(); navigate(route, { state: { openId: i.id } }); }
                        }}
                        onDelete={async (i) => {
                          if (!base44.entities[ENTITY_MAP[i._module]]) return;
                          await base44.entities[ENTITY_MAP[i._module]].delete(i.id).catch(() => {});
                          setDocs(prev => prev.filter(d => d.id !== i.id));
                        }}
                        size={14}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
