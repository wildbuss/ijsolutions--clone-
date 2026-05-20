import { useState, useEffect, useRef } from 'react';
import { serialFetch } from '../lib/apiQueue';
import { stripHtml } from '@/lib/utils';
import { useParams, useOutletContext, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { stripHtmlTags } from '../lib/htmlUtils';
import { AlertTriangle, Plus, Search, Calendar, MapPin, User, RefreshCw, ChevronLeft } from 'lucide-react';
import SignatureModal from '../components/signature/SignatureModal';
import { InAppPdfViewer } from '../components/pdf/InAppPdfViewer';
import { CardIconBar } from '../components/pdf/CardIconBar';
import SharedEmailModal from '../components/shared/SharedEmailModal';
import PostSaveChoiceModal from '../components/shared/PostSaveChoiceModal';
import { useApp } from '@/lib/AppContext';
import { notify } from '../lib/useNotifications';
import { logHistorique } from '../lib/historique';
import { useAdminSettings } from '../lib/useAdminSettings';
import { exportIncidentPDF } from '../lib/pdf/pdfIncident';
import { getOrGeneratePdfUrl } from '../lib/pdfViewHelper';
import { savePDFToDatabase } from '../lib/pdfUtils.jsx';
import IncidentFormComplete from '../components/incidents/IncidentFormComplete';
import { sanitizeForm } from '../lib/sanitizeForm';

// Correction 5 — 3 statuts uniquement
const STATUTS = ['initie', 'ouvert', 'ferme'];
// v2026-05-06 types normalisés
const TYPES = ['Rapport seulement', 'Premiers soins', 'Traitement médical', 'Soins refusés', 'Travail restreint', 'Temps perdu', 'Mort'];

const STATUT_COLORS = {
  'initie': 'bg-gray-100 text-gray-700',
  'ouvert': 'bg-blue-100 text-blue-700',
  'ferme':  'bg-green-100 text-green-700',
};

const STATUT_LABELS = {
  'initie': 'Initié',
  'ouvert': 'Ouvert',
  'ferme':  'Fermé',
};

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";



export default function Incidents() {
  const { id: projetIdParam } = useParams();
  const { t } = useOutletContext();
  const navigate = useNavigate();
  const { allowDeleteSignedDocuments } = useAdminSettings();
  const { projects: contextProjects } = useApp();
  const [items, setItems] = useState([]);
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterProjet, setFilterProjet] = useState(projetIdParam ?? '');
  const [postSaveModal, setPostSaveModal] = useState(null);
  const [error, setError] = useState(null);
  const [pdfViewer, setPdfViewer] = useState(null);
  const [emailModal, setEmailModal] = useState(null);
  const [signModal, setSignModal] = useState(null);
  const handleSign = async ({ key, dataURL }) => {
    await base44.entities.Incident.update(signModal.id, { [key]: dataURL, is_locked: true, locked_at: new Date().toISOString() });
    notify('Signature enregistrée.', 'success');
    setSignModal(null);
    load();
  };

  // Ouvrir le formulaire directement si ?new=1 dans l'URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') setModal('create');
  }, []);

  const normalize = (item) => ({
    ...item,
    titre:              item.titre             ?? item.title           ?? '',
    numero:             item.numero            ?? item.number          ?? '',
    statut:             item.statut            ?? item.status          ?? 'ouvert',
    lieu:               item.lieu              ?? item.location        ?? '',
    rapporte_par:       item.rapporte_par      ?? item.reportedBy      ?? item.rapportePar ?? '',
    date_incident:      item.date_incident     ?? item.incidentDate    ?? item.dateIncident ?? '',
    date_cloture:       item.date_cloture      ?? item.closureDate     ?? item.dateCloture ?? '',
    type_incident:      item.type_incident     ?? item.incidentType    ?? item.typeIncident ?? '',
    gravite:            item.gravite           ?? item.severity        ?? item.gravité ?? 'mineur',
    enqueteur:          item.enqueteur         ?? item.investigator    ?? '',
    description:        item.description       ?? '',
    blessures:          item.blessures         ?? item.injuries        ?? '',
    dommages_materiels: item.dommages_materiels ?? item.materialDamage ?? '',
    actions_immediates: item.actions_immediates ?? item.immediateActions ?? '',
    notes:              item.notes             ?? item.note            ?? '',
    projet_id:          item.projet_id         ?? item.projetId        ?? item.projectId ?? '',
  });

  const loadingRef = useRef(false);

  const load = async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const query = projetIdParam ? { projet_id: projetIdParam } : {};
      const [data, ps] = await serialFetch([
        () => base44.entities.Incident.filter(query, '-created_date'),
        () => base44.entities.Projet.list('-created_date'),
      ]);
      setItems((data || []).map(normalize));
      setProjets(ps || []);
    } catch (err) {
      setError('Impossible de charger les données. Vérifiez votre connexion.');
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  useEffect(() => { load(); }, [projetIdParam]);

  const getProjetName = (id) => {
    const all = contextProjects.length > 0 ? contextProjects : projets;
    const p = all.find(p => p.id === id);
    return p?.display_name || p?.nom || p?.name || '';
  };

  const handleSave = async (rawForm) => {
    const form = sanitizeForm(rawForm);
    const projetNom = getProjetName(form.projet_id || projetIdParam);
    let saved;
    if (modal?.id) {
      saved = await base44.entities.Incident.update(modal.id, form);
      notify('Incident mis à jour.', 'success');
      logHistorique({ document_type: 'Incident', document_id: modal.id, document_titre: form.titre, document_numero: form.numero, action: form.statut !== modal.statut ? 'statut_change' : 'modification', ancien_statut: modal.statut, nouveau_statut: form.statut, projet_id: form.projet_id, projet_nom: projetNom });
    } else {
      saved = await base44.entities.Incident.create(form);
      notify('Incident créé.', 'success');
      logHistorique({ document_type: 'Incident', document_id: saved?.id || 'new', document_titre: form.titre, document_numero: form.numero, action: 'creation', projet_id: form.projet_id, projet_nom: projetNom });
    }
    setModal(null);
    load();
    // Correction 14 — Modal post-save
    setPostSaveModal({ item: { ...form, id: saved?.id || modal?.id, projet_nom: projetNom } });
  };

  const handleDelete = async () => {
    await base44.entities.Incident.delete(confirm.id);
    notify(`"${stripHtml(confirm.titre || '')}" supprimé.`, 'warning');
    logHistorique({ document_type: 'Incident', document_id: confirm.id, document_titre: confirm.titre, document_numero: confirm.numero, action: 'suppression', projet_id: confirm.projet_id, projet_nom: getProjetName(confirm.projet_id) });
    setConfirm(null);
    load();
  };

  const filtered = items.filter(i => {
    if (search && !i.titre?.toLowerCase().includes(search.toLowerCase()) && !i.numero?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatut && i.statut !== filterStatut) return false;
    if (filterType && i.type_incident !== filterType) return false;
    if (filterProjet && i.projet_id !== filterProjet) return false;
    return true;
  });

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div className="flex items-center gap-3">
          {projetIdParam && (
            <button
              onClick={() => navigate(`/projets/${projetIdParam}/dashboard`)}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-9 h-9 rounded-lg bg-red-100 text-red-700 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Incidents</h1>
            <p className="text-xs text-muted-foreground">{filtered.length} sur {items.length}</p>
          </div>
        </div>
        <div className="sm:ml-auto flex flex-wrap gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher…"
              className="pl-9 pr-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring w-44" />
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
          <button onClick={() => setModal('create')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Nouvel incident
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          <span className="flex-1">{error}</span>
          <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 transition-colors">
            <RefreshCw className="w-3 h-3" /> Réessayer
          </button>
        </div>
      )}

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2 mb-4">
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

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-44 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-12 text-center">
          <AlertTriangle className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm mb-4">{search ? 'Aucun résultat.' : 'Aucun incident. Créez le premier.'}</p>
          {!search && <button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2 mx-auto"><Plus className="w-4 h-4" /> Nouvel incident</button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {filtered.map(item => {
            return (
              <div key={item.id} className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-start gap-2 flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                         <div className="font-semibold text-foreground leading-tight truncate">{stripHtmlTags(item.titre)}</div>
                         {item.numero && <div className="text-xs text-muted-foreground">{item.numero}</div>}
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap flex-shrink-0 ${STATUT_COLORS[item.statut ?? 'initie'] ?? 'bg-gray-100 text-gray-500'}`}>
                      {STATUT_LABELS[item.statut ?? 'initie']}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {item.type_incident && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-medium">{item.type_incident}</span>
                    )}
                  </div>
                  <div className="space-y-1 text-xs text-muted-foreground">
                    {item.date_incident && <div className="flex items-center gap-1.5"><Calendar className="w-3 h-3" />{item.date_incident}</div>}
                    {item.lieu && <div className="flex items-center gap-1.5"><MapPin className="w-3 h-3" />{item.lieu}</div>}
                    {item.rapporte_par && <div className="flex items-center gap-1.5"><User className="w-3 h-3" />{item.rapporte_par}</div>}
                    {!projetIdParam && item.projet_id && <div>{getProjetName(item.projet_id)}</div>}
                    {item.enqueteur && <div>Enquêteur : {item.enqueteur}</div>}
                  </div>
                  {item.description && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{stripHtmlTags(item.description)}</p>}
                </div>
                <div className="px-4 py-2.5 bg-muted/30 border-t border-border flex justify-end gap-1 flex-wrap">
                  <CardIconBar
                    item={item}
                    onView={async (i) => {
                      const url = await getOrGeneratePdfUrl('Incident', i.id, i.pdf_url || '', (v) => setPdfViewer(v), i);
                      if (url && typeof url === 'string') setPdfViewer({ url, item: i });
                    }}
                    onEmail={(i) => setEmailModal(i)}
                    onSign={(i) => setSignModal(i)}
                    onEdit={async (i) => {
                      // FIX: charger objet complet avant ouverture — garantit signatures+révision présents
                      try { const full = await base44.entities.Incident.get(i.id); setModal(full || i); }
                      catch { setModal(i); }
                    }}
                    onDelete={(!item.is_locked || allowDeleteSignedDocuments) ? (i) => setConfirm(i) : undefined}
                    entityName="Incident"
                    onRefresh={load}
                    size={14}
                  />
                </div>
              </div>
            );
            })}
            </div>
            )}

            {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-4xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">{modal?.id ? 'Modifier incident' : 'Nouvel incident'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
            </div>
            <div className="p-6">
              <IncidentFormComplete item={modal?.id ? modal : null} projets={projets} projetIdFixed={projetIdParam} onSave={handleSave} onCancel={() => setModal(null)} />
            </div>
          </div>
        </div>
      )}

      {/* Confirm delete */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-xl max-w-sm w-full p-6">
            <h3 className="font-semibold text-foreground mb-2">Supprimer cet incident ?</h3>
            <p className="text-sm text-muted-foreground mb-4">{stripHtmlTags(confirm.titre || '')}</p>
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
        title={`Signer — ${signModal?.numero || stripHtmlTags(signModal?.titre) || 'Incident'}`}
        signataires={[{ key: 'signature_image', label: 'Signataire' }]}
        onSave={handleSign}
        onClose={() => setSignModal(null)}
      />

      <SharedEmailModal
        isOpen={!!emailModal}
        onClose={() => setEmailModal(null)}
        defaultSubject={emailModal ? `Rapport d'incident ${emailModal.revision || emailModal.numero || ''} — ${stripHtmlTags(emailModal.titre) || ''}${emailModal.type_incident ? ' [' + emailModal.type_incident + ']' : ''}` : ''}
         defaultBody={`Bonjour,\n\nVeuillez trouver ci-joint le rapport d'incident ${emailModal?.revision || emailModal?.numero || ''}.\n\nObjet : ${stripHtmlTags(emailModal?.titre || '')}\nType : ${emailModal?.type_incident || '—'}\nProjet : ${emailModal?.projet_nom || '—'}\nDate : ${emailModal?.date_incident || '—'}\n\nCordialement,\nInterlag Construction`}
        pdfFilename={`INCIDENT-${emailModal?.revision || emailModal?.numero || 'export'}.pdf`}
        pdfUrl={emailModal?.pdf_url && !emailModal.pdf_url?.startsWith('blob:') ? emailModal.pdf_url : null}
        pdfGeneratorFn={emailModal ? async () => exportIncidentPDF(emailModal, emailModal.projet_nom || '', emailModal.numero_projet || '') : null}
        extraAttachments={(emailModal?.pieces_jointes || []).map(pj => typeof pj === 'string' ? { nom: pj, url: pj } : pj)}
        moduleName="Incident"
      />

      {/* Correction 14 — Modal post-save */}
      <PostSaveChoiceModal
        open={!!postSaveModal}
        documentLabel={postSaveModal?.item?.numero ? `${postSaveModal.item.numero} — ${stripHtmlTags(postSaveModal.item.titre)}` : stripHtmlTags(postSaveModal?.item?.titre)}
        onSendEmail={() => { setEmailModal(postSaveModal?.item); setPostSaveModal(null); }}
        onSaveOnly={() => setPostSaveModal(null)}
      />
    </div>
  );
}