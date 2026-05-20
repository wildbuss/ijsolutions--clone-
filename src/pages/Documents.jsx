import { useState, useEffect, useRef } from 'react';
import { stripHtml } from '@/lib/utils';
import { useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { serialFetch } from '../lib/apiQueue';
import { FolderOpen, FileText, Table2, Download, Eye, RefreshCw, Search, LayoutGrid, List } from 'lucide-react';
import { notify } from '../lib/useNotifications';
import { openDocumentPdf } from '../lib/pdfViewHelper';
import { InAppPdfViewer } from '../components/pdf/InAppPdfViewer';

const MODULES = {
  Livrable:    { label: 'Livrables',        color: 'bg-blue-100 text-blue-700' },
  Observation: { label: 'Observation',       color: 'bg-red-100 text-red-700' },
  Incident:    { label: 'Incident',          color: 'bg-red-100 text-red-700' },
  Inspection:  { label: 'Inspection',        color: 'bg-red-100 text-red-700' },
  Reunion:     { label: 'Réunion',           color: 'bg-violet-100 text-violet-700' },
  BonTravail:  { label: 'Bon de travail',    color: 'bg-orange-100 text-orange-700' },
  ODCP:        { label: 'ODCP',              color: 'bg-green-900/20 text-green-900' },
  DailyReport: { label: 'Rapport journalier', color: 'bg-orange-50 text-orange-600' },
};

const CATEGORY_TABS = [
  { id: 'tous', label: 'Tous' },
  { id: 'Livrable', label: 'Livrables' },
  { id: 'sste', label: 'SSTE', modules: ['Observation', 'Incident', 'Inspection'] },
  { id: 'Reunion', label: 'Réunions' },
  { id: 'BonTravail', label: 'Bons de travail' },
  { id: 'ODCP', label: 'ODCP' },
];

function normalize(record, module) {
  return {
    id: record.id,
    module,
    numero: record.numero || record.number || '—',
    titre: record.titre || record.title || record.dossier_titre || 'Sans titre',
    projet_nom: record.projet_nom || record.projectName || record.dossier_titre || '—',
    numero_projet: record.numero_projet || record.projectNumber || '—',
    pdf_url: record.pdf_url || null,
    excel_url: record.excel_url || null,
    created_date: record.created_date,
    is_locked: record.is_locked || false,
  };
}

function DocumentCard({ doc, onView, onDownload, onGenerate, isGenerating }) {
  const isNew = new Date() - new Date(doc.created_date) < 7 * 24 * 60 * 60 * 1000;
  const moduleConfig = MODULES[doc.module];
  
  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow p-4">
      <div className="flex items-start gap-3 mb-3">
        <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
          {doc.pdf_url ? <FileText className="w-5 h-5 text-red-600" /> : <FileText className="w-5 h-5 text-gray-400" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-foreground truncate">{doc.numero} — {stripHtml(doc.titre)}</div>
          <p className="text-xs text-muted-foreground mt-0.5">{doc.projet_nom}</p>
        </div>
        {isNew && <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full flex-shrink-0 font-medium">Nouveau</span>}
        {doc.is_locked && <span className="text-green-600 text-xs font-semibold flex-shrink-0">🔒</span>}
      </div>

      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${moduleConfig?.color}`}>
          {moduleConfig?.label}
        </span>
        <span className="text-xs text-muted-foreground">
          {new Date(doc.created_date).toLocaleDateString('fr-CA')}
        </span>
      </div>

      <div className="flex gap-2">
        {doc.pdf_url ? (
          <>
            <button type="button" onClick={(e) => { e.stopPropagation(); onView(doc); }} title="Voir" disabled={isGenerating} className="flex-1 px-3 py-2 text-xs rounded-lg bg-primary/10 text-primary hover:bg-primary/20 font-medium transition-colors flex items-center justify-center gap-1 disabled:opacity-60">
              <Eye className="w-3.5 h-3.5" /> Voir
            </button>
            <button onClick={() => onDownload(doc.pdf_url, `${doc.numero}.pdf`)} title="Télécharger" className="px-3 py-2 text-xs rounded-lg border border-border hover:bg-muted transition-colors">
              <Download className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <button type="button" onClick={() => onGenerate(doc)} disabled={isGenerating}
            className="flex-1 px-3 py-2 text-xs rounded-lg bg-amber-100 text-amber-700 hover:bg-amber-200 font-medium transition-colors flex items-center justify-center gap-1 disabled:opacity-60">
            {isGenerating ? <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" strokeOpacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10"/></svg> : <RefreshCw className="w-3.5 h-3.5" />}
            {isGenerating ? 'Génération…' : 'Générer PDF'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function Documents() {
  const { t } = useOutletContext();
  const [docs, setDocs] = useState([]);
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterModule, setFilterModule] = useState('');
  const [filterType, setFilterType] = useState(''); // tous, pdf, excel
  const [filterProjet, setFilterProjet] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // grid ou list
  const [activeTab, setActiveTab] = useState('tous');
  const [generating, setGenerating] = useState(null);
  const [pdfViewer, setPdfViewer] = useState(null);

  const loadingRef = useRef(false);

  const load = async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const [livrables, dailyReports, observations, incidents, inspections, reunions, bts, odcps, ps] = await serialFetch([
        () => base44.entities.Livrable.list('-created_date', 500).catch(() => []),
        () => base44.entities.DailyReport.list('-created_date', 500).catch(() => []),
        () => base44.entities.Observation.list('-created_date', 500).catch(() => []),
        () => base44.entities.Incident.list('-created_date', 500).catch(() => []),
        () => base44.entities.Inspection.list('-created_date', 500).catch(() => []),
        () => base44.entities.Reunion.list('-created_date', 500).catch(() => []),
        () => base44.entities.BonTravail.list('-created_date', 500).catch(() => []),
        () => base44.entities.ODCP.list('-created_date', 500).catch(() => []),
        () => base44.entities.Projet.list('-created_date').catch(() => []),
      ]);

      const allDocs = [
        ...livrables.map(r => normalize(r, 'Livrable')),
        ...observations.map(r => normalize(r, 'Observation')),
        ...incidents.map(r => normalize(r, 'Incident')),
        ...inspections.map(r => normalize(r, 'Inspection')),
        ...reunions.map(r => normalize(r, 'Reunion')),
        ...bts.map(r => normalize(r, 'BonTravail')),
        ...odcps.map(r => normalize(r, 'ODCP')),
        ...(dailyReports || []).map(r => normalize(r, 'DailyReport')),
      ].sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

      setDocs(allDocs);
      setProjets(Array.isArray(ps) ? ps : []);
    } catch (err) {
      notify('Erreur lors du chargement des documents', 'error');
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = docs.filter(d => {
    if (search && !d.titre.toLowerCase().includes(search.toLowerCase()) &&
        !d.numero.toLowerCase().includes(search.toLowerCase()) &&
        !d.projet_nom.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterModule && d.module !== filterModule) return false;
    if (filterType === 'pdf' && !d.pdf_url) return false;
    if (filterType === 'excel' && !d.excel_url) return false;
    if (filterProjet && !d.projet_nom.includes(filterProjet)) return false;

    const tabModules = CATEGORY_TABS.find(t => t.id === activeTab)?.modules || [activeTab];
    if (activeTab !== 'tous' && !tabModules.includes(d.module)) return false;

    return true;
  });

  const handleView = async (doc) => {
    if (!doc?.id || !doc?.module) return;
    setGenerating(doc.id);
    try {
      await openDocumentPdf(
        doc.module, doc.id, doc.pdf_url || '',
        (v) => {
          setPdfViewer(v);
          setDocs(prev => prev.map(d => d.id === doc.id ? { ...d, pdf_url: v.url } : d));
        },
        doc
      );
    } catch (e) {
      console.error('[handleView]', e);
    } finally {
      setGenerating(null);
    }
  };
  
  const handleDownload = (url, name) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
  };

  const handleGenerate = (doc) => handleView(doc);

  const uniqueProjets = [...new Set(docs.map(d => d.projet_nom).filter(Boolean))];

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Documents</h1>
            <p className="text-xs text-muted-foreground">{filtered.length} document(s)</p>
          </div>
        </div>
        <div className="sm:ml-auto flex items-center gap-2">
          <button onClick={load} className="p-2 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground">
            <RefreshCw className="w-4 h-4" />
          </button>
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            <button onClick={() => setViewMode('grid')} className={`p-2 rounded ${viewMode === 'grid' ? 'bg-white text-foreground' : 'text-muted-foreground'}`}>
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button onClick={() => setViewMode('list')} className={`p-2 rounded ${viewMode === 'list' ? 'bg-white text-foreground' : 'text-muted-foreground'}`}>
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous | PDF | Excel</option>
          <option value="pdf">PDF</option>
          <option value="excel">Excel</option>
        </select>
        {uniqueProjets.length > 0 && (
          <select value={filterProjet} onChange={e => setFilterProjet(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="">Tous les projets</option>
            {uniqueProjets.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        )}
      </div>

      {/* Onglets */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {CATEGORY_TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 text-sm rounded-full font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id 
                ? 'bg-primary text-primary-foreground' 
                : 'border border-border text-muted-foreground hover:bg-muted'
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Documents */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-40 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12">
          <FolderOpen className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">{search ? 'Aucun résultat.' : 'Aucun document trouvé.'}</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(doc => <DocumentCard key={doc.id} doc={doc} onView={handleView} onDownload={handleDownload} onGenerate={handleGenerate} isGenerating={generating === doc.id} />)}
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">N°</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Titre</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Module</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Projet</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Date</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(doc => (
                <tr key={doc.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-foreground">{doc.numero}</td>
                  <td className="px-4 py-3">{stripHtml(doc.titre)}</td>
                  <td className="px-4 py-3"><span className={`text-xs px-2 py-1 rounded-full ${MODULES[doc.module]?.color}`}>{MODULES[doc.module]?.label}</span></td>
                  <td className="px-4 py-3 text-muted-foreground text-sm">{doc.projet_nom}</td>
                  <td className="px-4 py-3 text-muted-foreground text-sm">{new Date(doc.created_date).toLocaleDateString('fr-CA')}</td>
                  <td className="px-4 py-3 text-right">
                    {doc.pdf_url ? (
                      <div className="flex gap-1 justify-end">
                        <button type="button" onClick={() => handleView(doc)} disabled={generating === doc.id} className="p-1.5 rounded hover:bg-muted text-primary" title="Voir">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDownload(doc.pdf_url, `${doc.numero}.pdf`)} className="p-1.5 rounded hover:bg-muted text-muted-foreground" title="Télécharger">
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => handleGenerate(doc)} className="text-xs px-2 py-1 rounded bg-amber-100 text-amber-700 hover:bg-amber-200">
                        Générer PDF
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pdfViewer?.url && (
        <InAppPdfViewer url={pdfViewer.url} item={pdfViewer.item} onClose={() => setPdfViewer(null)} />
      )}
    </div>
  );
}