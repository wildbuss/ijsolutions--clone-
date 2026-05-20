import { useState, useEffect } from 'react';
import { stripHtml } from '@/lib/utils';
import { stripHtmlTags } from '../lib/htmlUtils';
import { useParams, useOutletContext, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useApp } from '@/lib/AppContext';
import {
  ClipboardCheck, Plus, Search,
  Calendar, MapPin, User, RefreshCw, Eye,
  FileText, Edit2, ChevronLeft
} from 'lucide-react';
import { CardIconBar } from '../components/pdf/CardIconBar';
import SharedEmailModal from '../components/shared/SharedEmailModal';
import PostSaveChoiceModal from '../components/shared/PostSaveChoiceModal';
import { notify } from '../lib/useNotifications';
import { logHistorique } from '../lib/historique';
import SignatureModal from '../components/signature/SignatureModal';
import { exportInspectionPDF } from '../lib/pdf/pdfInspection';
import { getOrGeneratePdfUrl } from '../lib/pdfViewHelper';
import { savePDFToDatabase } from '../lib/pdfUtils.jsx';
import { InAppPdfViewer } from '../components/pdf/InAppPdfViewer';
import InspectionFormComplete from '../components/inspections/InspectionFormComplete';
import { sanitizeForm } from '../lib/sanitizeForm';

const STATUTS = ['planifiée', 'en_cours', 'complétée', 'annulée'];
const TYPES = ['Sécurité', 'Qualité', 'Environnement', 'Général', 'Conformité', 'Pré-travaux', 'Santé et sécurité'];

const STATUT_COLORS = {
  'planifiée':  'bg-blue-100 text-blue-700',
  'en_cours':   'bg-amber-100 text-amber-700',
  'complétée':  'bg-green-100 text-green-700',
  'annulée':    'bg-gray-100 text-gray-500',
};
const STATUT_LABELS = {
  'planifiée': 'Planifiée',
  'en_cours':  'En cours',
  'complétée': 'Complétée',
  'annulée':   'Annulée',
};

// Calcule les stats de points d'inspection
function calcPoints(item) {
  // Priorité 1 : totaux précalculés en DB (sauvegardés par handleSubmit)
  const hasDBTotals = item.total_articles > 0;
  if (hasDBTotals) {
    const conformes     = item.total_conforme  || 0;
    const non_conformes = item.total_deficient || 0;
    const na            = item.total_so        || 0;
    const total         = item.total_articles  || 0;
    const applicable    = total - na;
    const pct = applicable > 0 ? Math.round((conformes / applicable) * 100) : 0;
    return { total, conformes, non_conformes, na, pct };
  }
  // Priorité 2 : sections chargées (après .get())
  const allArticles = (item.sections || []).flatMap(s => s.articles || []);
  const points = allArticles.length > 0 ? allArticles : (item.points_inspection || []);
  if (points.length === 0) return { total: 0, conformes: 0, non_conformes: 0, na: 0, pct: 0 };
  const conformes     = points.filter(p => p.reponse === 'conforme'     || p.statut === 'conforme').length;
  const non_conformes = points.filter(p => p.reponse === 'non_conforme' || p.statut === 'non_conforme').length;
  const na            = points.filter(p => p.reponse === 'so'           || p.statut === 'na').length;
  const applicable    = points.length - na;
  const pct = applicable > 0 ? Math.round((conformes / applicable) * 100) : 0;
  return { total: points.length, conformes, non_conformes, na, pct };
}

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

/* ── Barre de progression tricolore ── */
function ProgressBar({ conformes, non_conformes, na }) {
  const total = conformes + non_conformes + na;
  if (total === 0) {
    return (
      <div className="flex rounded overflow-hidden h-7 text-xs font-bold">
        <div className="flex-1 bg-green-500 flex items-center justify-center text-white">0</div>
        <div className="flex-1 bg-red-500 flex items-center justify-center text-white">0</div>
        <div className="flex-1 bg-slate-500 flex items-center justify-center text-white">0</div>
      </div>
    );
  }
  const pctV = Math.round((conformes / total) * 100);
  const pctR = Math.round((non_conformes / total) * 100);
  const pctG = 100 - pctV - pctR;
  return (
    <div className="flex rounded overflow-hidden h-7 text-xs font-bold">
      <div style={{ width: `${pctV}%` }} className="bg-green-500 flex items-center justify-center text-white min-w-[28px]">{conformes}</div>
      <div style={{ width: `${pctR}%` }} className="bg-red-500 flex items-center justify-center text-white min-w-[28px]">{non_conformes}</div>
      <div style={{ width: `${pctG}%` }} className="bg-slate-500 flex items-center justify-center text-white min-w-[28px]">{na}</div>
    </div>
  );
}

/* ancien InspectionForm remplacé par InspectionFormComplete */

/* ── Page principale ── */
export default function Inspections() {
  const { id: projetIdParam } = useParams();
  const { t } = useOutletContext();
  const navigate = useNavigate();
  const { projects: contextProjects } = useApp();
  const [items, setItems] = useState([]);
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [detailModal, setDetailModal] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterProjet, setFilterProjet] = useState(projetIdParam ?? '');
  const [error, setError] = useState(null);
  const [pdfViewer, setPdfViewer] = useState(null);
  const [postSaveModal, setPostSaveModal] = useState(null);

  const [emailModal, setEmailModal] = useState(null);
  const [signModal, setSignModal] = useState(null);

  // Ouvrir le formulaire directement si ?new=1 dans l'URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') setModal('create');
  }, []);

  const normalize = (item) => {
    // Résoudre inspecteur: string ou array → toujours string pour affichage
    const inspStr = Array.isArray(item.inspecteurs) && item.inspecteurs.length > 0
      ? item.inspecteurs.map(u => u.full_name || u.email || u.name || u).join(', ')
      : (item.inspecteur ?? item.inspector ?? '');
    return {
      ...item,
      titre:             item.titre           ?? item.title          ?? '',
      numero:            item.numero          ?? item.revision       ?? item.number ?? '',
      statut:            item.statut          ?? item.status         ?? 'planifiée',
      lieu:              item.lieu            ?? item.location       ?? '',
      inspecteur:        inspStr,
      inspecteurs:       Array.isArray(item.inspecteurs) ? item.inspecteurs : [],
      date_inspection:   item.date_inspection ?? item.inspectionDate ?? item.dateInspection ?? '',
      type_inspection:   item.type_inspection ?? item.typeInspection ?? item.inspectionType ?? '',
      cree_par:          item.cree_par        ?? item.createdBy      ?? '',
      observations_count: item.observations_count ?? item.observationsCount ?? 0,
      notes:             item.notes           ?? item.note           ?? '',
      projet_id:         item.projet_id       ?? item.projetId       ?? item.projectId ?? '',
      points_inspection: item.points_inspection ?? [],
      revision:          item.revision        ?? item.numero         ?? '',
      sections:          item.sections        ?? [],
      total_conforme:    item.total_conforme   ?? 0,
      total_deficient:   item.total_deficient  ?? 0,
      total_so:          item.total_so         ?? 0,
      total_articles:    item.total_articles   ?? 0,
    };
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const query = projetIdParam ? { projet_id: projetIdParam } : {};
      const [data, ps] = await Promise.all([
        base44.entities.Inspection.filter(query, '-created_date'),
        base44.entities.Projet.list('-created_date'),
      ]);
      setItems((data || []).map(normalize));
      setProjets(ps || []);
    } catch {
      setError('Impossible de charger les données. Vérifiez votre connexion.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [projetIdParam]);

  const getProjetName = (id) => projets.find(p => p.id === id)?.name ?? '';

  const handleSave = async (rawForm) => {
    const form = sanitizeForm(rawForm);
    const projetNom = getProjetName(form.projet_id || projetIdParam);
    let saved;
    if (modal?.id) {
      saved = await base44.entities.Inspection.update(modal.id, form);
      notify('Inspection mise à jour.', 'success');
      logHistorique({ document_type: 'Inspection', document_id: modal.id, document_titre: form.titre, document_numero: form.numero, action: form.statut !== modal.statut ? 'statut_change' : 'modification', ancien_statut: modal.statut, nouveau_statut: form.statut, projet_id: form.projet_id, projet_nom: projetNom });
    } else {
      saved = await base44.entities.Inspection.create(form);
      notify('Inspection créée.', 'success');
      logHistorique({ document_type: 'Inspection', document_id: saved?.id || 'new', document_titre: form.titre, document_numero: form.numero, action: 'creation', projet_id: form.projet_id, projet_nom: projetNom });
    }
    // Auto-generate PDF and store URL
    if (saved?.id) {
      try {
        const pdfDoc = await exportInspectionPDF({ ...form, id: saved.id }, projetNom);
        const filename = `INS-${form.revision || form.numero || 'export'}.pdf`;
        await savePDFToDatabase(pdfDoc, filename, base44.entities.Inspection, saved.id, 'inspection', { noDownload: true });
      } catch {}
    }
    setModal(null);
    load();
    setPostSaveModal({ item: { ...form, id: saved?.id || modal?.id, projet_nom: projetNom } });
  };

  const handleDelete = async () => {
    await base44.entities.Inspection.delete(confirm.id);
    notify(`"${stripHtml(confirm.titre || '')}" supprimée.`, 'warning');
    logHistorique({ document_type: 'Inspection', document_id: confirm.id, document_titre: confirm.titre, document_numero: confirm.numero, action: 'suppression', projet_id: confirm.projet_id, projet_nom: getProjetName(confirm.projet_id) });
    setConfirm(null);
    load();
  };

  const filtered = items.filter(i => {
    if (search && !i.titre?.toLowerCase().includes(search.toLowerCase()) &&
        !i.numero?.toLowerCase().includes(search.toLowerCase()) &&
        !i.inspecteur?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatut && i.statut !== filterStatut) return false;
    if (filterType && i.type_inspection !== filterType) return false;
    if (filterProjet && i.projet_id !== filterProjet) return false;
    return true;
  });

  // KPIs
  const kpiTotal = items.length;
  const kpiPlanifiee = items.filter(i => i.statut === 'planifiée').length;
  const kpiEnCours = items.filter(i => i.statut === 'en_cours').length;
  const now = new Date();
  const kpiCompleteesMois = items.filter(i => {
    if (i.statut !== 'complétée') return false;
    const d = new Date(i.date_inspection || i.created_date || '');
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
        <div className="flex items-center gap-3">
          {projetIdParam && (
            <button
              onClick={() => navigate(`/projets/${projetIdParam}/detail`)}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Inspections</h1>
            <p className="text-xs text-muted-foreground">{filtered.length} sur {items.length} inspections</p>
          </div>
        </div>
        <div className="sm:ml-auto flex flex-wrap gap-2">
          <button onClick={() => setModal('create')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Nouveau
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {[
          { label: 'Total', value: kpiTotal, color: 'text-foreground' },
          { label: 'Planifiées', value: kpiPlanifiee, color: 'text-blue-600' },
          { label: 'En cours', value: kpiEnCours, color: 'text-amber-600' },
          { label: 'Complétées ce mois', value: kpiCompleteesMois, color: 'text-green-600' },
        ].map(k => (
          <div key={k.label} className="bg-card rounded-xl border border-border p-4 text-center">
            <div className={`text-2xl font-bold ${k.color}`}>{k.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…"
            className="pl-9 pr-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring w-48" />
        </div>
        {!projetIdParam && (
        <select value={filterProjet} onChange={e => setFilterProjet(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les projets</option>
          {(contextProjects.length > 0 ? contextProjects : projets).map(p => (
            <option key={p.id} value={p.id}>{p.display_name || p.name}</option>
          ))}
        </select>
        )}
        <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les types</option>
          {TYPES.map(ty => <option key={ty} value={ty}>{ty}</option>)}
        </select>
        <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les statuts</option>
          {STATUTS.map(s => <option key={s} value={s}>{STATUT_LABELS[s]}</option>)}
        </select>
        {(search || filterStatut || filterType || filterProjet) && (
          <button onClick={() => { setSearch(''); setFilterStatut(''); setFilterType(''); setFilterProjet(''); }}
            className="px-3 py-2 text-sm rounded-lg border border-border hover:bg-muted text-muted-foreground transition-colors">
            ✕ Réinitialiser
          </button>
        )}
      </div>

      {/* Chips statut */}
      <div className="flex flex-wrap gap-2 mb-5">
        {STATUTS.map(s => {
          const count = items.filter(i => i.statut === s).length;
          if (count === 0) return null;
          return (
            <button key={s} onClick={() => setFilterStatut(f => f === s ? '' : s)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${filterStatut === s ? (STATUT_COLORS[s] ?? '') + ' border-current' : 'border-border text-muted-foreground hover:bg-muted'}`}>
              {STATUT_LABELS[s]} ({count})
            </button>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          <span className="flex-1">{error}</span>
          <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 transition-colors">
            <RefreshCw className="w-3 h-3" /> Réessayer
          </button>
        </div>
      )}

      {/* Cards */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-36 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-12 text-center">
          <ClipboardCheck className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm mb-4">{search ? 'Aucun résultat.' : 'Aucune inspection. Créez la première.'}</p>
          {!search && (
            <button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2 mx-auto">
              <Plus className="w-4 h-4" /> Nouvelle inspection
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(item => {
            const pts = calcPoints(item);
            return (
              <div key={item.id} className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow">
                {/* Card header */}
                <div className="p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="flex-1 min-w-0">
                        <span className="font-semibold text-foreground leading-tight">{stripHtmlTags(item.titre || "")}</span>
                        <div className="flex items-center gap-2 flex-wrap mt-0.5">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUT_COLORS[item.statut] ?? 'bg-gray-100 text-gray-500'}`}>
                            {STATUT_LABELS[item.statut] ?? item.statut}
                          </span>
                          {item.projet_id && (
                            <span className="text-xs text-muted-foreground">{item.projet_nom || getProjetName(item.projet_id)}</span>
                          )}
                        </div>
                        {item.cree_par && <div className="text-xs text-muted-foreground mt-0.5">Créé par : {item.cree_par}</div>}
                      </div>
                      {(item.revision || item.numero) && (
                        <span className="px-2 py-0.5 text-xs font-mono font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 whitespace-nowrap flex-shrink-0 mt-0.5">
                          {item.revision || item.numero}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Niveau d'accomplissement */}
                <div className="px-4 pb-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                    <span>Niveau d'accomplissement</span>
                    <span className="font-semibold">{pts.pct}%</span>
                  </div>
                  {pts.total > 0 ? (
                    <ProgressBar conformes={pts.conformes} non_conformes={pts.non_conformes} na={pts.na} />
                  ) : (
                    <div className="flex rounded overflow-hidden h-7 text-xs font-bold">
                      <div className="flex-1 bg-green-500 flex items-center justify-center text-white">0</div>
                      <div className="flex-1 bg-red-500 flex items-center justify-center text-white">0</div>
                      <div className="flex-1 bg-slate-500 flex items-center justify-center text-white">0</div>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="px-4 py-2 mt-1 flex items-center gap-2 flex-wrap">
                  <button onClick={() => setDetailModal(item)}
                    className="flex-1 flex items-center justify-center gap-2 py-1.5 text-sm border border-border rounded-lg hover:bg-muted transition-colors text-muted-foreground">
                    <Eye className="w-4 h-4" /> Voir
                  </button>
                  <CardIconBar
                    item={item}
                    onView={async (i) => {
                      const url = await getOrGeneratePdfUrl('Inspection', i.id, i.pdf_url || '', (v) => setPdfViewer(v), i);
                      if (url && typeof url === 'string') setPdfViewer({ url, item: i });
                    }}
                    onEmail={(i) => setEmailModal(i)}
                    onSign={(i) => setSignModal(i)}
                    onEdit={async (i) => {
                        // FIX: charger objet complet avant ouverture — garantit signatures+sections présents
                        try { const full = await base44.entities.Inspection.get(i.id); setModal(full || i); }
                        catch { setModal(i); }
                      }}
                    onDelete={(i) => setConfirm(i)}
                    entityName="Inspection"
                    onRefresh={load}
                    size={14}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal création/édition */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-4xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">{modal?.id ? 'Modifier inspection' : 'Nouvelle inspection'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
            </div>
            <div className="p-6">
              <InspectionFormComplete item={modal?.id ? modal : null} projets={projets} projetIdFixed={projetIdParam} onSave={handleSave} onCancel={() => setModal(null)} />
            </div>
          </div>
        </div>
      )}

      {/* Modal détail */}
      {detailModal && (
        <InspectionDetailModal
          item={detailModal}
          projetName={getProjetName(detailModal.projet_id)}
          onEdit={() => { setModal(detailModal); setDetailModal(null); }}
          onClose={() => setDetailModal(null)}
          onRefresh={load}
        />
      )}

      {/* Confirm delete */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-xl max-w-sm w-full p-6">
            <h3 className="font-semibold text-foreground mb-2">Supprimer cette inspection ?</h3>
            <p className="text-sm text-muted-foreground mb-4">{stripHtml(confirm.titre || '')}</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirm(null)} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
              <button onClick={handleDelete} className="px-4 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors">Supprimer</button>
            </div>
          </div>
        </div>
      )}

      {pdfViewer && (
        <InAppPdfViewer url={pdfViewer.url} item={pdfViewer.item} onClose={() => setPdfViewer(null)} />
      )}

      <SignatureModal
        open={!!signModal}
        title={`Signer — ${signModal?.numero || signModal?.titre || 'Inspection'}`}
        signataires={[{ key: 'signature_inspecteur', label: 'Inspecteur' }]}
        onSave={async ({ key, dataURL }) => {
          await base44.entities.Inspection.update(signModal.id, { [key]: dataURL, is_locked: true, locked_at: new Date().toISOString() });
          notify('Signature enregistrée.', 'success');
          setSignModal(null);
          load();
        }}
        onClose={() => setSignModal(null)}
      />

      <PostSaveChoiceModal
        open={!!postSaveModal}
        documentLabel={postSaveModal?.item?.numero
          ? `${postSaveModal.item.numero} — ${postSaveModal.item.titre || ''}`
          : postSaveModal?.item?.titre || ''}
        onSendEmail={() => { setEmailModal(postSaveModal?.item); setPostSaveModal(null); }}
        onSaveOnly={() => setPostSaveModal(null)}
      />

      <SharedEmailModal
        isOpen={!!emailModal}
        onClose={() => setEmailModal(null)}
        defaultSubject={`Rapport d'inspection ${emailModal?.numero || ''} — ${stripHtmlTags(emailModal?.titre || '')}`}
        defaultBody={`Bonjour,\n\nVeuillez trouver ci-joint le rapport d'inspection suivant :\n\nNuméro : ${emailModal?.numero || '—'}\nTitre : ${stripHtmlTags(emailModal?.titre || '—')}\nProjet : ${emailModal?.projet_nom || getProjetName(emailModal?.projet_id) || '—'}\nDate : ${emailModal?.date_inspection || '—'}\nInspecteur : ${emailModal?.inspecteur || '—'}\n\nCordialement,\nInterlag Construction`}
        pdfFilename={`INS-${emailModal?.revision || emailModal?.numero || 'export'}.pdf`}
        pdfUrl={null}
        pdfGeneratorFn={emailModal ? async () => {
          const projetNom = emailModal.projet_nom || getProjetName(emailModal.projet_id);
          return await exportInspectionPDF(emailModal, projetNom);
        } : null}
        extraAttachments={(emailModal?.pieces_jointes || []).filter(a => a?.url)}
        moduleName="Inspection"
      />
    </div>
  );
}

/* ── Modal Détail Inspection ── */
function InspectionDetailModal({ item, projetName, onEdit, onClose, onRefresh }) {
  const pts = calcPoints(item);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-2xl my-4">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-start justify-between sticky top-0 bg-card z-10">
          <div className="flex-1 min-w-0 pr-4">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-semibold text-foreground">{stripHtmlTags(item.titre || "")}</h2>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUT_COLORS[item.statut] ?? 'bg-gray-100 text-gray-500'}`}>
                {STATUT_LABELS[item.statut] ?? item.statut}
              </span>
              {item.type_inspection && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">{item.type_inspection}</span>
              )}
            </div>
            {item.numero && <div className="text-xs text-muted-foreground mt-0.5">{item.numero}</div>}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={onEdit} className="px-3 py-1.5 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
              <Edit2 className="w-3.5 h-3.5 inline mr-1" />Modifier
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Infos générales */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            {item.date_inspection && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="w-4 h-4 flex-shrink-0" />
                <span>Date : <span className="text-foreground font-medium">{item.date_inspection}</span></span>
              </div>
            )}
            {item.lieu && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="w-4 h-4 flex-shrink-0" />
                <span>Lieu : <span className="text-foreground font-medium">{item.lieu}</span></span>
              </div>
            )}
            {item.inspecteur && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <User className="w-4 h-4 flex-shrink-0" />
                <span>Inspecteur : <span className="text-foreground font-medium">{item.inspecteur}</span></span>
              </div>
            )}
            {projetName && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <ClipboardCheck className="w-4 h-4 flex-shrink-0" />
                <span>Projet : <span className="text-foreground font-medium">{projetName}</span></span>
              </div>
            )}
          </div>

          {/* Progression */}
          <div>
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="font-medium text-foreground">Niveau d'accomplissement</span>
              <span className="font-bold text-foreground">{pts.pct}%</span>
            </div>
            <ProgressBar conformes={pts.conformes} non_conformes={pts.non_conformes} na={pts.na} />
            <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-green-500 inline-block" />{pts.conformes} conformes</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" />{pts.non_conformes} non-conformes</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-slate-500 inline-block" />{pts.na} N/A</span>
            </div>
          </div>

          {/* Points d'inspection */}
          {(item.points_inspection || []).length > 0 && (
            <div>
              <h3 className="font-semibold text-foreground text-sm mb-3">Points d'inspection ({item.points_inspection.length})</h3>
              <div className="space-y-2">
                {item.points_inspection.map((pt, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 border border-border">
                    <span className={`mt-0.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${pt.statut === 'conforme' ? 'bg-green-500' : pt.statut === 'non_conforme' ? 'bg-red-500' : 'bg-slate-400'}`} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-foreground">{stripHtml(pt.description || '')}</div>
                      {pt.categorie && <div className="text-xs text-muted-foreground">{pt.categorie}</div>}
                      {pt.commentaire && <div className="text-xs text-muted-foreground italic mt-0.5">{pt.commentaire}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions requises */}
          {item.actions_requises && (
            <div>
              <h3 className="font-semibold text-foreground text-sm mb-2">Actions requises</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-line">{item.actions_requises}</p>
            </div>
          )}

          {/* Notes */}
          {item.notes && (
            <div>
              <h3 className="font-semibold text-foreground text-sm mb-2">Notes</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-line">{item.notes}</p>
            </div>
          )}

          {/* Signature */}
          {item.signature_inspecteur && (
            <div>
              <h3 className="font-semibold text-foreground text-sm mb-2">Signature inspecteur</h3>
              <img src={item.signature_inspecteur} alt="Signature" className="max-h-24 border border-border rounded-lg p-2 bg-white" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}