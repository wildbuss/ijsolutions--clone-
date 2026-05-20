import { useState, useEffect } from 'react';
import { stripHtml } from '@/lib/utils';
import { useParams, useOutletContext, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { stripHtmlTags } from '../lib/htmlUtils';
import { Eye, Plus, Search, Calendar, MapPin, User, RefreshCw, ChevronLeft } from 'lucide-react';
import { notify } from '../lib/useNotifications';
import { logHistorique } from '../lib/historique';
import SignatureModal from '../components/signature/SignatureModal';
import { useApp } from '@/lib/AppContext';
import { useAdminSettings } from '../lib/useAdminSettings';
import { exportObservationPDF } from '../lib/pdf/pdfObservation';
import { getOrGeneratePdfUrl } from '../lib/pdfViewHelper';
import { savePDFToDatabase } from '../lib/pdfUtils.jsx';
import { InAppPdfViewer } from '../components/pdf/InAppPdfViewer';
import { CardIconBar } from '../components/pdf/CardIconBar';
import ObservationForm, { STATUTS, PRIORITES } from '../components/observations/ObservationForm';
import PostSaveChoiceModal from '../components/shared/PostSaveChoiceModal';
import SharedEmailModal from '../components/shared/SharedEmailModal';
import { sanitizeForm } from '../lib/sanitizeForm';

const STATUT_COLORS = {
  initie: 'bg-blue-100 text-blue-700',
  ferme:  'bg-gray-100 text-gray-500',
};
const STATUT_LABELS = { initie: 'Initié', ferme: 'Fermé' };

const PRIORITE_COLORS = {
  faible: 'bg-gray-100 text-gray-600',
  moyen:  'bg-blue-100 text-blue-700',
  eleve:  'bg-amber-100 text-amber-700',
};
const PRIORITE_LABELS = { faible: 'Faible', moyen: 'Moyen', eleve: 'Élevé' };

export default function Observations() {
  const { id: projetIdParam } = useParams();
  const { t } = useOutletContext();
  const navigate = useNavigate();
  const { allowDeleteSignedDocuments } = useAdminSettings();
  const { projects: contextProjects } = useApp();
  const [items, setItems] = useState([]);
  const [projets, setProjets] = useState([]);
  const [dbLocale, setDbLocale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [postSaveModal, setPostSaveModal] = useState(null);
  const [emailModal, setEmailModal] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [filterPriorite, setFilterPriorite] = useState('');
  const [filterProjet, setFilterProjet] = useState(projetIdParam ?? '');
  const [error, setError] = useState(null);
  const [pdfViewer, setPdfViewer] = useState(null);
  const [signModal, setSignModal] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') setModal('create');
  }, []);

  const normalize = (item) => ({
    ...item,
    titre:              item.titre             ?? '',
    numero:             item.numero            ?? '',
    statut:             item.statut            ?? 'initie',
    lieu:               item.lieu              ?? '',
    entreprise:         item.entreprise        ?? '',
    rapporte_par:       item.rapporte_par      ?? '',
    date_observation:   item.date_observation  ?? '',
    date_echeance:      item.date_echeance     ?? '',
    type_observation:   item.type_observation  ?? '',
    priorite:           item.priorite          ?? 'moyen',
    description:        item.description       ?? '',
    actions_correctives: item.actions_correctives ?? '',
    notes:              item.notes             ?? '',
    projet_id:          item.projet_id         ?? '',
    comportements_contributifs: item.comportements_contributifs ?? [],
    conditions_contributives:   item.conditions_contributives   ?? [],
    dangers:                    item.dangers                    ?? [],
    distribution:               item.distribution               ?? [],
    // Nouveaux champs Mathis (v2026-05-06)
    titre_description:        item.titre_description        ?? '',
    article_reference_desc:   item.article_reference_desc   ?? '',
    photos_description:       item.photos_description       ?? [],
    titre_mesure:             item.titre_mesure             ?? '',
    article_reference_mesure: item.article_reference_mesure ?? '',
    photos_mesure:            item.photos_mesure            ?? [],
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const query = projetIdParam ? { projet_id: projetIdParam } : {};
      const pid = projetIdParam ?? '__global__';
      const [data, ps, dbs] = await Promise.all([
        base44.entities.Observation.filter(query, '-created_date', 30),
        base44.entities.Projet.list('-created_date', 30),
        base44.entities.DbLocale.filter({ projet_id: pid }, '-created_date', 10),
      ]);
      setItems((data || []).map(normalize));
      setProjets(ps || []);
      setDbLocale(dbs?.[0] || null);
    } catch (err) {
      setError('Impossible de charger les données. Vérifiez votre connexion.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [projetIdParam]);

  const getProjetName = (id) => projets.find(p => p.id === id)?.nom || projets.find(p => p.id === id)?.name || '';

  const handleSave = async (rawForm) => {
    const form = sanitizeForm(rawForm);
    const projetNom = getProjetName(form.projet_id || projetIdParam);
    let saved;
    if (modal?.id) {
      saved = await base44.entities.Observation.update(modal.id, form);
      notify('Observation mise à jour.', 'success');
      logHistorique({ document_type: 'Observation', document_id: modal.id, document_titre: form.titre, document_numero: form.numero, action: form.statut !== modal.statut ? 'statut_change' : 'modification', ancien_statut: modal.statut, nouveau_statut: form.statut, projet_id: form.projet_id, projet_nom: projetNom });
    } else {
      saved = await base44.entities.Observation.create(form);
      notify('Observation créée.', 'success');
      logHistorique({ document_type: 'Observation', document_id: saved?.id || 'new', document_titre: form.titre, document_numero: form.numero, action: 'creation', projet_id: form.projet_id, projet_nom: projetNom });
    }
    // Auto-generate PDF and store URL
    if (saved?.id) {
      try {
        const doc = await exportObservationPDF({ ...form, id: saved.id }, projetNom);
        const filename = `OBS-${form.revision || form.numero || saved.id?.slice(0,8)}.pdf`;
        await savePDFToDatabase(doc, filename, base44.entities.Observation, saved.id, 'observation', { noDownload: true });
      } catch {}
    }
    setModal(null);
    load();
    setPostSaveModal({ item: { ...form, id: saved?.id || modal?.id, projet_nom: projetNom } });
  };

  const handleDelete = async () => {
    await base44.entities.Observation.delete(confirm.id);
    notify(`"${stripHtml(confirm.titre || '')}" supprimée.`, 'warning');
    logHistorique({ document_type: 'Observation', document_id: confirm.id, document_titre: confirm.titre, document_numero: confirm.numero, action: 'suppression', projet_id: confirm.projet_id, projet_nom: getProjetName(confirm.projet_id) });
    setConfirm(null);
    load();
  };

  const filtered = items.filter(i => {
    if (search && !i.titre?.toLowerCase().includes(search.toLowerCase()) && !i.numero?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatut && i.statut !== filterStatut) return false;
    if (filterPriorite && i.priorite !== filterPriorite) return false;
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
          <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Observations</h1>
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
          <select value={filterPriorite} onChange={e => setFilterPriorite(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="">Toutes priorités</option>
            {PRIORITES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
          <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="">Tous les statuts</option>
            {STATUTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <button onClick={() => setModal('create')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Nouvelle observation
          </button>
        </div>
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

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        {STATUTS.map(s => {
          const count = items.filter(i => i.statut === s.value).length;
          if (count === 0) return null;
          return (
            <button key={s.value} onClick={() => setFilterStatut(f => f === s.value ? '' : s.value)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${filterStatut === s.value ? (STATUT_COLORS[s.value] ?? '') + ' border-current' : 'border-border text-muted-foreground hover:bg-muted'}`}>
              {s.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-44 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-12 text-center">
          <Eye className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm mb-4">{search ? 'Aucun résultat.' : 'Aucune observation. Créez la première.'}</p>
          {!search && <button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2 mx-auto"><Plus className="w-4 h-4" /> Nouvelle observation</button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {filtered.map(item => (
            <div key={item.id} className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow">
              <div className="p-4">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-start gap-2 flex-1 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Eye className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground leading-tight truncate">{stripHtmlTags(item.titre || '')}</div>
                      {item.numero && <div className="text-xs text-muted-foreground">{item.numero}</div>}
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap flex-shrink-0 ${STATUT_COLORS[item.statut] ?? 'bg-gray-100 text-gray-500'}`}>
                    {STATUT_LABELS[item.statut] ?? item.statut}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {item.priorite && (
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${PRIORITE_COLORS[item.priorite] ?? 'bg-gray-100 text-gray-600'}`}>
                      {PRIORITE_LABELS[item.priorite] ?? item.priorite}
                    </span>
                  )}
                  {item.type_observation && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-medium">{item.type_observation}</span>
                  )}
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                  {item.date_observation && <div className="flex items-center gap-1.5"><Calendar className="w-3 h-3" />{item.date_observation}</div>}
                  {item.lieu && <div className="flex items-center gap-1.5"><MapPin className="w-3 h-3" />{item.lieu}</div>}
                  {item.entreprise && <div className="text-xs truncate">🏢 {item.entreprise}</div>}
                  {item.rapporte_par && <div className="flex items-center gap-1.5"><User className="w-3 h-3" />{item.rapporte_par}</div>}
                  {!projetIdParam && item.projet_id && <div>{getProjetName(item.projet_id)}</div>}
                  {item.distribution?.length > 0 && <div className="text-xs">📧 {item.distribution.length} destinataire(s)</div>}
                  {item.dangers?.length > 0 && <div className="truncate">⚠️ {item.dangers.slice(0, 2).join(', ')}{item.dangers.length > 2 ? '…' : ''}</div>}
                </div>
                {item.description && (
                  <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                    {stripHtmlTags(item.description)}
                  </p>
                )}
              </div>
              <div className="px-4 py-2.5 bg-muted/30 border-t border-border flex justify-end gap-1 flex-wrap">
                <CardIconBar
                  item={item}
                  onView={async (i) => {
                    const url = await getOrGeneratePdfUrl('Observation', i.id, i.pdf_url || '', (v) => setPdfViewer(v), i);
                    if (url && typeof url === 'string') setPdfViewer({ url, item: i });
                  }}
                  onEmail={(i) => setEmailModal(i)}
                  onSign={(i) => setSignModal(i)}
                  onEdit={async (i) => {
                      // FIX: charger objet complet avant ouverture — garantit signatures+révision présents
                      try { const full = await base44.entities.Observation.get(i.id); setModal(full || i); }
                      catch { setModal(i); }
                    }}
                  onDelete={(!item.is_locked || allowDeleteSignedDocuments) ? (i) => setConfirm(i) : undefined}
                  entityName="Observation"
                  onRefresh={load}
                  size={14}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal formulaire */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-3xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">{modal?.id ? 'Modifier observation' : 'Nouvelle observation'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
            </div>
            <div className="p-6">
              <ObservationForm
                item={modal?.id ? modal : null}
                projets={projets}
                projetIdFixed={projetIdParam}
                dbLocale={dbLocale}
                onSave={handleSave}
                onCancel={() => setModal(null)}
              />
            </div>
          </div>
        </div>
      )}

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
        defaultSubject={`Observation SSTE ${emailModal?.revision || emailModal?.numero || ''} — ${emailModal ? getProjetName(emailModal.projet_id) : ''}${emailModal?.date_observation ? ' du ' + emailModal.date_observation : ''}`}
        defaultBody={`Bonjour,\n\nVeuillez trouver ci-joint l'observation SSTE ${emailModal?.revision || emailModal?.numero || ''}.\n\nObjet : ${stripHtmlTags(emailModal?.titre || '')}\nProjet : ${emailModal ? getProjetName(emailModal.projet_id) : ''}\nDate : ${emailModal?.date_observation || '—'}\n\nCordialement,\nInterlag Construction`}
        pdfFilename={`OBS-${emailModal?.revision || emailModal?.numero || 'export'}.pdf`}
        pdfUrl={emailModal?.pdf_url && !emailModal.pdf_url?.startsWith('blob:') ? emailModal.pdf_url : null}
                pdfGeneratorFn={emailModal ? async () => exportObservationPDF(emailModal, emailModal.projet_nom || '', emailModal.numero_projet || '') : null}
        extraAttachments={(emailModal?.pieces_jointes || []).map(pj => typeof pj === 'string' ? { nom: pj, url: pj } : pj)}
        moduleName="Observation"
      />

      {/* Confirm delete */}
      {confirm && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="bg-card rounded-xl shadow-xl max-w-sm w-full p-6">
          <h3 className="font-semibold text-foreground mb-2">Supprimer cette observation ?</h3>
          <p className="text-sm text-muted-foreground mb-4">{confirm.numero || stripHtmlTags(confirm.titre || '')}</p>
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
        title={`Signer — ${signModal?.numero || signModal?.titre || 'Observation'}`}
        signataires={[{ key: 'signature_image', label: 'Signataire' }]}
        onSave={async ({ key, dataURL }) => {
          await base44.entities.Observation.update(signModal.id, { [key]: dataURL, is_locked: true, locked_at: new Date().toISOString() });
          notify('Signature enregistrée.', 'success');
          setSignModal(null);
          load();
        }}
        onClose={() => setSignModal(null)}
      />
      </div>
      );
      }