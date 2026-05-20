import { useState, useEffect, useRef } from 'react';
import { stripHtml } from '@/lib/utils';
import { useParams, useOutletContext, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { stripHtmlTags } from '../lib/htmlUtils';
import { Plus, Package, Search, Bell, ChevronLeft } from 'lucide-react';
import { CardIconBar } from '../components/pdf/CardIconBar';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import LivrableForm from '../components/livrables/LivrableForm';
import LivrableDetailModal from '../components/livrables/LivrableDetailModal';
import PostSaveChoiceModal from '../components/shared/PostSaveChoiceModal';
import SharedEmailModal from '../components/shared/SharedEmailModal';
import { InAppPdfViewer } from '../components/pdf/InAppPdfViewer';
import SignatureModal from '../components/signature/SignatureModal';
import { notify } from '../lib/useNotifications';
import { logHistorique } from '../lib/historique';
import { exportLivrablePDF } from '../lib/pdf/pdfLivrable';
import { getOrGeneratePdfUrl } from '../lib/pdfViewHelper';
import { sanitizeForm } from '../lib/sanitizeForm';
import {
  TYPES_LIVRABLE, STATUTS_LIVRABLE, STATUT_LIVRABLE_LABELS, STATUT_LIVRABLE_COLORS,
  isSoumettreAvantDepasse,
} from '../lib/livrable-constants';

const TAGS_DASHBOARD = [
  { label: 'Tous', type: 'all' },
  { label: 'AB', type: 'type', value: 'AB' },
  { label: 'AI', type: 'type', value: 'AI' },
  { label: 'AP', type: 'type', value: 'AP' },
  { label: 'AL', type: 'type', value: 'AL' },
  { label: 'QRT', type: 'type', value: 'QRT' },
  { label: 'DMT', type: 'type', value: 'DMT' },
  { label: 'Approuvé', type: 'statut', value: 'approuve' },
  { label: 'En attente', type: 'statut', value: 'en_attente' },
  { label: 'En retard', type: 'overdue' },
];

export default function Livrables() {
  const { id: projetIdParam } = useParams();
  const { t } = useOutletContext();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [bts, setBts]     = useState([]);
  const [odcps, setOdcps] = useState([]);
  const [projets, setProjets] = useState([]);
  const [dbLocale, setDbLocale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [viewModal, setViewModal] = useState(null);
  const [postSaveModal, setPostSaveModal] = useState(null);
  const [emailModal, setEmailModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [signModal, setSignModal] = useState(null);
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState('all');
  const [filterStatut, setFilterStatut] = useState('');
  const [filterProjet, setFilterProjet] = useState(projetIdParam || '');

  const loadingRef = useRef(false);
  const lastLoadRef = useRef(0);
  const projetsLoadedRef = useRef(false);

  const load = async (force = false) => {
    // Throttle: ignore si dernier chargement il y a moins de 2s (sauf force)
    const now = Date.now();
    if (!force && now - lastLoadRef.current < 2000) return;
    if (loadingRef.current) return;
    loadingRef.current = true;
    lastLoadRef.current = now;
    setLoading(true);
    try {
      const query = projetIdParam ? { projet_id: projetIdParam } : {};
      // Ne recharger projets et dbLocale qu'au premier chargement
      if (!projetsLoadedRef.current) {
        const promises = [
          base44.entities.Livrable.filter(query, '-created_date', 100),
          base44.entities.Projet.list('-created_date', 50),
        ];
        if (projetIdParam) {
          promises.push(base44.entities.DbLocale.filter({ projet_id: projetIdParam }, '-created_date', 5));
        }
        const [data, ps, dbs] = await Promise.all(promises);
        setItems(data || []);
    setBts(await base44.entities.BonTravail.list('-created_date', 500).catch(() => []));
    setOdcps(await base44.entities.ODCP.list('-created_date', 500).catch(() => []));
        setProjets(ps || []);
        if (dbs) setDbLocale(dbs?.[0] || null);
        projetsLoadedRef.current = true;
      } else {
        // Rechargements suivants : livrables seulement
        const data = await base44.entities.Livrable.filter(query, '-created_date', 100);
        setItems(data || []);
      }
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => { projetsLoadedRef.current = false; load(true); }, [projetIdParam]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') setModal('create');
  }, []);

  const getProjetName = (id) => { const p = projets.find(x => x.id === id); return p?.display_name || p?.nom || p?.name || ''; };

  const handleSave = async (rawForm) => {
    const form = sanitizeForm(rawForm);
    const projetNom = getProjetName(form.projet_id || projetIdParam);
    let saved;
    if (modal?.id) {
      saved = await base44.entities.Livrable.update(modal.id, form);
      notify('Livrable mis à jour.', 'success');
      logHistorique({ document_type: 'Livrable', document_id: modal.id, document_titre: form.titre, document_numero: form.numero, action: form.statut !== modal.statut ? 'statut_change' : 'modification', ancien_statut: modal.statut, nouveau_statut: form.statut, projet_id: form.projet_id, projet_nom: projetNom });
    } else {
      saved = await base44.entities.Livrable.create(form);
      notify('Livrable créé.', 'success');
      logHistorique({ document_type: 'Livrable', document_id: saved?.id || 'new', document_titre: form.titre, document_numero: form.numero, action: 'creation', projet_id: form.projet_id, projet_nom: projetNom });
    }
    setModal(null);
    load();
    if (saved) setPostSaveModal({ item: { ...saved, projet_nom: projetNom }, projetNom });
  };

  const handleDelete = async () => {
    await base44.entities.Livrable.delete(confirm.id);
    notify(`Livrable "${stripHtml(confirm.titre.titre)}" supprimé.`, 'warning');
    logHistorique({ document_type: 'Livrable', document_id: confirm.id, document_titre: confirm.titre, document_numero: confirm.numero, action: 'suppression', projet_id: confirm.projet_id, projet_nom: getProjetName(confirm.projet_id) });
    setConfirm(null);
    load();
  };

  const handleSign = async ({ key, dataURL }) => {
    await base44.entities.Livrable.update(signModal.id, { [key]: dataURL });
    notify('Signature enregistrée.', 'success');
    setSignModal(null);
    load();
  };

  const generateAndSavePDF = async (item) => {
    const projetNom = getProjetName(item.projet_id) || item.projet_nom || '';
    const doc = await exportLivrablePDF(
      { ...item, projet_nom: projetNom },
      projetNom,
      item.numero_projet || ''
    );
    if (!doc) return null;
    const { savePDFToDatabase } = await import('../lib/pdfUtils.jsx');
    const filename = `LIVRABLE-${(item.type_livrable || 'L').toUpperCase()}-${item.revision || item.numero || item.id?.slice(0,8) || 'export'}.pdf`;
    const url = await savePDFToDatabase(doc, filename, base44.entities.Livrable, item.id, 'pdfs', { noDownload: true });
    return url;
  };

  const handleExportPDF = async (item) => {
    try {
      const url = await generateAndSavePDF(item);
      if (url) { notify('PDF généré !', 'success'); load(); }
      else { notify('PDF exporté !', 'success'); }
    } catch { notify('Erreur export PDF', 'error'); }
  };

  const handleEmailWithPDF = async (item) => {
    try {
      const url = await generateAndSavePDF(item);
      setEmailModal({ ...item, projet_nom: getProjetName(item.projet_id), pdf_url: url || item.pdf_url });
      if (url) load();
    } catch {
      setEmailModal({ ...item, projet_nom: getProjetName(item.projet_id) });
    }
  };

  // Filtrage avec tags
  const applyTagFilter = (item, tag) => {
    if (!tag || tag === 'all') return true;
    const found = TAGS_DASHBOARD.find(tg => tg.label === tag || tg.value === tag);
    if (!found) return true;
    if (found.type === 'type') return item.type_livrable === found.value;
    if (found.type === 'statut') return item.statut === found.value || item.reponse_attente === found.value;
    if (found.type === 'overdue') return isSoumettreAvantDepasse(item.soumettre_avant);
    return true;
  };

  const filtered = items.filter(i => {
    if (search && !i.titre?.toLowerCase().includes(search.toLowerCase()) && !i.numero?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatut && i.statut !== filterStatut) return false;
    if (filterProjet && i.projet_id !== filterProjet) return false;
    if (!applyTagFilter(i, activeTag)) return false;
    return true;
  });

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <div className="flex items-center gap-3">
          {projetIdParam && (
            <button
              onClick={() => navigate(`/projets/${projetIdParam}/detail`)}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">{t('livrables.title')}</h1>
            <p className="text-xs text-muted-foreground">{filtered.length} sur {items.length}</p>
          </div>
        </div>
        <div className="sm:ml-auto flex flex-wrap gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('common.search')}
              className="pl-9 pr-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring w-44" />
          </div>
          {!projetIdParam && (
            <select value={filterProjet} onChange={e => setFilterProjet(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="">Tous les projets</option>
              {projets.map(p => <option key={p.id} value={p.id}>{p.display_name || p.nom || p.name}</option>)}
            </select>
          )}
          <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="">Tous les statuts</option>
            {STATUTS_LIVRABLE.map(s => <option key={s} value={s}>{STATUT_LIVRABLE_LABELS[s]}</option>)}
          </select>
          <button onClick={() => setModal('create')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> {t('livrables.new')}
          </button>
        </div>
      </div>

      {/* Tags de filtrage rapide */}
      <div className="flex flex-wrap gap-1.5 mb-4">
        {TAGS_DASHBOARD.map(tag => {
          const isActive = activeTag === (tag.type === 'all' ? 'all' : tag.label);
          return (
            <button key={tag.label}
              onClick={() => setActiveTag(isActive ? 'all' : (tag.type === 'all' ? 'all' : tag.label))}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                isActive
                  ? tag.type === 'overdue'
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-primary text-primary-foreground border-primary'
                  : 'border-border text-muted-foreground hover:bg-muted'
              }`}>
              {tag.label}
              {tag.type === 'overdue' && (
                <span className="ml-1">({items.filter(i => isSoumettreAvantDepasse(i.soumettre_avant)).length})</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-44 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState message={search ? t('common.noResults') : 'Aucun livrable. Créez le premier.'}
          action={!search && (
            <button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2">
              <Plus className="w-4 h-4" /> {t('livrables.new')}
            </button>
          )} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {filtered.map(item => {
            const retard = isSoumettreAvantDepasse(item.soumettre_avant);
            return (
              <div key={item.id} className={`bg-card rounded-xl border overflow-hidden hover:shadow-md transition-shadow ${retard ? 'border-blue-300' : 'border-border'}`}>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center flex-shrink-0">
                        <Package className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <div className="font-semibold text-foreground text-sm leading-tight truncate">{stripHtmlTags(item.titre || '')}</div>
                          {retard && (
                            <Bell className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" title="Soumettre avant dépassé" />
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {item.numero && <div className="text-xs text-muted-foreground">{item.numero}</div>}
                          {item.type_livrable && <span className="text-xs px-1.5 py-0.5 bg-muted rounded font-medium">{item.type_livrable}</span>}
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0 ${STATUT_LIVRABLE_COLORS[item.statut] || 'bg-gray-100 text-gray-600'}`}>
                      {STATUT_LIVRABLE_LABELS[item.statut] || item.statut}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground mt-2">
                    {!projetIdParam && item.projet_id && <div>{getProjetName(item.projet_id)}</div>}
                    {item.etat && <div>État : <span className="font-medium">{item.etat === 'initie' ? 'Initié' : 'Fermé'}</span></div>}
                    {item.soumettre_avant && (
                      <div className={`flex items-center gap-1 ${retard ? 'text-blue-600 font-medium' : ''}`}>
                        {retard && <Bell className="w-3 h-3" />}
                        Soumettre avant : {item.soumettre_avant}
                      </div>
                    )}
                    {item.date_echeance && <div>Échéance : {item.date_echeance}</div>}
                    {item.distribution?.length > 0 && <div>📧 {item.distribution.length} destinataire(s)</div>}
                  </div>
                </div>

                <div className="px-4 py-2 bg-muted/30 border-t border-border flex items-center justify-end gap-1">
                  {/* Cloche échéance */}
                  {(() => {
                    const isOverdue = item.date_echeance && new Date() > new Date(item.date_echeance);
                    return (
                      <button
                        type="button"
                        title={item.date_echeance ? `Échéance : ${item.date_echeance}${isOverdue ? ' — Dépassée' : ''}` : 'Aucune date d\'échéance'}
                        className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 p-1.5 rounded-md flex items-center justify-center transition-all duration-150 ${isOverdue ? 'text-blue-500' : 'text-gray-300'}`}
                      >
                        <Bell className="w-3.5 h-3.5" />
                      </button>
                    );
                  })()}
                  <CardIconBar
                    item={item}
                    onView={async (i) => {
                      const url = await getOrGeneratePdfUrl('Livrable', i.id, i.pdf_url || '', (v) => setViewModal({ isPdfViewer: true, url: v.url, item: i }), i);
                      if (url) { setViewModal({ isPdfViewer: true, url, item: i }); }
                    }}
                    onEmail={() => handleEmailWithPDF(item)}
                    onSign={() => setSignModal(item)}
                    onEdit={async () => {
                      try { const full = await base44.entities.Livrable.get(item.id); setModal(full || item); }
                      catch { setModal(item); }
                    }}
                    onDelete={() => setConfirm(item)}
                    onExportPDF={() => handleExportPDF(item)}
                    entityName="Livrable"
                    onRefresh={load}
                    size={14}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal formulaire */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-3xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">{modal?.id ? t('common.edit') : t('livrables.new')}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
            </div>
            <div className="p-6">
              <LivrableForm
                livrable={modal?.id ? modal : null}
                projets={projets}
                projetIdFixed={projetIdParam}
                dbLocale={dbLocale}
                allBTs={bts || []}
                allODCPs={odcps || []}
                onSave={handleSave}
                onCancel={() => setModal(null)}
                t={t}
              />
            </div>
          </div>
        </div>
      )}

      {viewModal && viewModal.isPdfViewer ? (
        <InAppPdfViewer url={viewModal.url} item={viewModal.item} onClose={() => setViewModal(null)} />
      ) : viewModal ? (
        <LivrableDetailModal livrable={viewModal} projetName={getProjetName(viewModal.projet_id)} onClose={() => setViewModal(null)} t={t} />
      ) : null}

      <PostSaveChoiceModal
        open={!!postSaveModal}
        documentLabel={postSaveModal?.item?.numero ? `${postSaveModal.item.numero} — ${stripHtmlTags(postSaveModal.item.titre || '')}` : stripHtmlTags(postSaveModal?.item?.titre || '')}
        onSendEmail={() => { setEmailModal(postSaveModal?.item); setPostSaveModal(null); }}
        onSaveOnly={() => setPostSaveModal(null)}
      />

      <SharedEmailModal
        isOpen={!!emailModal}
        onClose={() => setEmailModal(null)}
        defaultTo={(emailModal?.distribution || []).join(', ')}
        defaultSubject={`Livrable ${emailModal?.type_livrable || ''} ${emailModal?.revision || emailModal?.numero || ''} — ${emailModal?.projet_nom || getProjetName(emailModal?.projet_id)}`}
        defaultBody={`Bonjour,\n\nVeuillez trouver ci-joint le livrable ${emailModal?.type_livrable || ''} ${emailModal?.revision || emailModal?.numero || ''}.\n\nObjet : ${stripHtmlTags(emailModal?.titre || '')}\nProjet : ${emailModal?.projet_nom || getProjetName(emailModal?.projet_id) || '—'}\nStatut : ${emailModal?.statut || '—'}\n\nCordialement,\nInterlag Construction`}
        pdfFilename={`LIVRABLE-${(emailModal?.type_livrable || 'L').toUpperCase()}-${emailModal?.revision || emailModal?.numero || 'export'}.pdf`}
        pdfUrl={emailModal?.pdf_url && !emailModal.pdf_url?.startsWith('blob:') ? emailModal.pdf_url : null}
                pdfGeneratorFn={emailModal ? async () => exportLivrablePDF(emailModal, emailModal.projet_nom || '', emailModal.numero_projet || '') : null}
        extraAttachments={emailModal?.pieces_jointes || []}
        moduleName="Livrable"
      />

      {/* Bouton email direct depuis la carte reste fonctionnel */}
      {emailModal && !postSaveModal && false && null}

      <ConfirmDialog open={!!confirm} title={t('common.confirm_delete')} message={confirm?.titre}
        onConfirm={handleDelete} onCancel={() => setConfirm(null)} t={t} />

      <SignatureModal
        open={!!signModal}
        title={`Signer — ${signModal?.numero || signModal?.titre || 'Livrable'}`}
        signataires={[
          { key: 'signature_client', label: 'Client' },
          { key: 'signature_responsable', label: 'Responsable' },
        ]}
        onSave={handleSign}
        onClose={() => setSignModal(null)}
      />
    </div>
  );
}