import { useState, useEffect } from 'react';
import { stripHtml } from '@/lib/utils';
import { stripHtmlTags } from '../lib/htmlUtils';
import { useParams, useOutletContext, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Plus, Wrench, Search, DollarSign, Calendar, Link2, FileDown, ChevronLeft } from 'lucide-react';
import SignatureModal from '../components/signature/SignatureModal';
import { CardIconBar } from '../components/pdf/CardIconBar';
import { exportBTPDF } from '../lib/pdf/pdfBT';
import { getOrGeneratePdfUrl } from '../lib/pdfViewHelper';
import { savePDFToDatabase } from '../lib/pdfUtils.jsx';
import { InAppPdfViewer } from '../components/pdf/InAppPdfViewer';
import PostSaveChoiceModal from '../components/shared/PostSaveChoiceModal';
import SharedEmailModal from '../components/shared/SharedEmailModal';
import StatutBadge from '../components/StatutBadge';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import BTForm from '../components/bt/BTForm';

import { notify } from '../lib/useNotifications';
import { logHistorique } from '../lib/historique';
import { sanitizeForm } from '../lib/sanitizeForm';

const STATUTS_BT = [
  { value: 'en_finalisation', label: 'En finalisation' },
  { value: 'pret_revision', label: 'Prêt pour révision' },
  { value: 'ferme', label: 'Fermé' },
];

const STATUT_COLORS = {
  en_finalisation: 'bg-amber-100 text-amber-700',
  pret_revision: 'bg-blue-100 text-blue-700',
  ferme: 'bg-green-100 text-green-700',
};

function BTBadge({ statut }) {
  const s = STATUTS_BT.find(x => x.value === statut);
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUT_COLORS[statut] || 'bg-gray-100 text-gray-600'}`}>
      {s?.label || statut}
    </span>
  );
}

export default function BonsTravail() {
  const { id: projetIdParam } = useParams();
  const { t } = useOutletContext();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [projets, setProjets] = useState([]);
  const [odcps, setOdcps] = useState([]);
  const [livrables, setLivrables] = useState([]);
  const [dbLocales, setDbLocales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const [postSaveModal, setPostSaveModal] = useState(null);
  const [emailModal, setEmailModal] = useState(null);
  const [signModal, setSignModal] = useState(null);
  const [search, setSearch] = useState('');

  const handleSign = async ({ key, dataURL }) => {
    await base44.entities.BonTravail.update(signModal.id, { [key]: dataURL, is_locked: true, locked_at: new Date().toISOString() });
    notify('Signature enregistrée.', 'success');
    setSignModal(null);
    load();
  };
  const [filterStatut, setFilterStatut] = useState('');
  const [filterProjet, setFilterProjet] = useState(projetIdParam || '');
  const [pdfViewer, setPdfViewer] = useState(null);

  const load = async () => {
    setLoading(true);
    const query = projetIdParam ? { projet_id: projetIdParam } : {};
    const [data, ps, dbs, allODCPs] = await Promise.all([
      base44.entities.BonTravail.filter(query, '-created_date'),
      base44.entities.Projet.list('-created_date'),
      base44.entities.DbLocale.list('-created_date'),
      base44.entities.ODCP.list('-created_date', 500),
    ]);
    setItems(data);
    setProjets(ps);
    setDbLocales(dbs);
    setOdcps(allODCPs);
    setLivrables(await base44.entities.Livrable.list('-created_date', 500).catch(() => []));
    setLoading(false);
  };

  useEffect(() => { load(); }, [projetIdParam]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') setModal('create');
  }, []);

  const getDbLocale = (projetId) => dbLocales.find(d => d.projet_id === projetId) || {};
  const getProjetName = (id) => { const p = projets.find(p => p.id === id); return p?.display_name || p?.nom || p?.name || ''; };
  const getODCPNum = (id) => { const o = odcps.find(o => o.id === id); return o ? (o.numero || 'ODCP') : null; };

  const handleSave = async (rawForm) => {
    const form = sanitizeForm(rawForm);
    const projetNom = getProjetName(form.projet_id || projetIdParam);
    let created = null;
    if (modal?.id) {
      await base44.entities.BonTravail.update(modal.id, form);
      notify('Bon de travail mis à jour.', 'success');
      logHistorique({ document_type: 'BonTravail', document_id: modal.id, document_titre: form.titre, document_numero: form.numero, action: form.statut !== modal.statut ? 'statut_change' : 'modification', ancien_statut: modal.statut, nouveau_statut: form.statut, projet_id: form.projet_id, projet_nom: projetNom });
    } else {
      created = await base44.entities.BonTravail.create(form);
      // Link to ODCP if provided
      if (form.odcp_id && created?.id) {
        const odcp = odcps.find(o => o.id === form.odcp_id);
        if (odcp) {
          const btLies = [...(odcp.bt_lies || [])];
          if (!btLies.includes(created.id)) {
            await base44.entities.ODCP.update(form.odcp_id, { bt_lies: [...btLies, created.id] });
          }
        }
      }
      notify('Bon de travail créé.', 'success');
      logHistorique({ document_type: 'BonTravail', document_id: created?.id || 'new', document_titre: form.titre, document_numero: form.numero, action: 'creation', projet_id: form.projet_id, projet_nom: projetNom });
    }
    setModal(null);
    load();
    // PostSave choice only on creation
    if (!modal?.id) {
      const projetNom = getProjetName(form.projet_id || projetIdParam);
      setPostSaveModal({ item: { ...form, id: created?.id || modal?.id, projet_nom: projetNom } });
    }
  };


  const handleDelete = async () => {
    await base44.entities.BonTravail.delete(confirm.id);
    notify(`BT "${stripHtml(confirm.titre || "")}" supprimé.`, 'warning');
    logHistorique({ document_type: 'BonTravail', document_id: confirm.id, document_titre: confirm.titre, document_numero: confirm.numero, action: 'suppression', projet_id: confirm.projet_id, projet_nom: getProjetName(confirm.projet_id) });
    setConfirm(null);
    load();
  };

  const filtered = items.filter(i => {
    if (search && !i.titre?.toLowerCase().includes(search.toLowerCase()) && !i.numero?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatut && i.statut !== filterStatut) return false;
    if (filterProjet && i.projet_id !== filterProjet) return false;
    return true;
  });

  const fmt = (n) => (n || 0).toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });

  // Lire depuis nouveaux champs ou fallback anciens
  const totalMO = (item) => item.total_main_oeuvre ?? (item.lignes_main_oeuvre || item.main_oeuvre || []).reduce((s, r) => s + (r.sous_total || 0), 0);
  const totalMac = (item) => item.total_machinerie ?? (item.lignes_machinerie || item.machinerie || []).reduce((s, r) => s + (r.sous_total || 0), 0);
  const totalMat = (item) => item.total_materiaux ?? (item.lignes_materiaux || item.materiaux || []).reduce((s, r) => s + (r.sous_total || 0), 0);

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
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
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Billets de temps et matériaux</h1>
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
              {projets.map(p => <option key={p.id} value={p.id}>{p.nom||p.nom_projet|| p.name||'Projet $(p.id)'}</option>)}
            </select>
          )}
          <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
            <option value="">Tous les statuts</option>
            {STATUTS_BT.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <button onClick={() => setModal('create')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Billet de temps et matériaux
          </button>
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        {STATUTS_BT.map(s => {
          const count = items.filter(i => i.statut === s.value && (filterProjet ? i.projet_id === filterProjet : true)).length;
          if (count === 0) return null;
          return (
            <button key={s.value} onClick={() => setFilterStatut(f => f === s.value ? '' : s.value)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${filterStatut === s.value ? (STATUT_COLORS[s.value] || '') + ' border-current' : 'border-border text-muted-foreground hover:bg-muted'}`}>
              {s.label} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-44 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState message={search ? t('common.noResults') : 'Aucun billet trouvé. Créez le premier billet de temps et matériaux.'}
          action={!search && (
            <button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2">
              <Plus className="w-4 h-4" /> Billet de temps et matériaux
            </button>
          )} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(item => (
            <div key={item.id} className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow">
              {/* Header */}
              <div className="p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center flex-shrink-0">
                  <Wrench className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-foreground leading-tight">{stripHtmlTags(item.titre || '')}</div>
                    <BTBadge statut={item.statut || 'en_finalisation'} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground">
                    {item.date_travaux && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{item.date_travaux}</span>}
                    {!projetIdParam && getProjetName(item.projet_id) && <span>· {getProjetName(item.projet_id)}</span>}
                  </div>
                  {item.numero && (
                    <div className="mt-1">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-700 border border-teal-200 text-xs font-mono font-semibold">
                        {item.numero}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              {/* Meta */}
              <div className="px-4 py-2 bg-muted/30 border-t border-b border-border flex flex-wrap gap-4 text-xs text-muted-foreground">
                {item.contrat && <span>Contrat : {item.contrat}</span>}
                {item.commande_par && <span>Commandé par : {item.commande_par}</span>}
                {(item.reference_odcp_id || item.odcp_id) && getODCPNum(item.reference_odcp_id || item.odcp_id) && (
                  <span className="flex items-center gap-1"><Link2 className="w-3 h-3" />ODCP lié : {getODCPNum(item.reference_odcp_id || item.odcp_id)}</span>
                )}
                {item.meteo?.conditions && <span>🌤 {item.meteo.conditions}{item.meteo.temperature ? `, ${item.meteo.temperature}°C` : ''}</span>}
              </div>
              {/* Financier */}
              <div className="px-4 py-3 flex items-center justify-between">
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span>MO : <span className="font-medium text-foreground">{fmt(totalMO(item))}</span></span>
                  <span>Mac : <span className="font-medium text-foreground">{fmt(totalMac(item))}</span></span>
                  <span>Mat : <span className="font-medium text-foreground">{fmt(totalMat(item))}</span></span>
                  <span className="flex items-center gap-1 font-bold text-primary"><DollarSign className="w-3 h-3" />TOTAL : {fmt(item.montant_total)}</span>
                </div>
                <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                  <CardIconBar
                   item={item}
                   onView={async (i) => {
                     const url = await getOrGeneratePdfUrl('BonTravail', i.id, i.pdf_url || '', (v) => setPdfViewer(v), i);
                     if (url && typeof url === 'string') setPdfViewer({ url, item: i });
                   }}
                   onEmail={(i) => setEmailModal(i)}
                   onSign={(i) => setSignModal(i)}
                   onEdit={async (i) => {
                      // FIX: charger objet complet avant ouverture — garantit signatures+révision présents
                      try { const full = await base44.entities.BonTravail.get(i.id); setModal(full || i); }
                      catch { setModal(i); }
                    }}
                   onDelete={!item.is_locked ? (i) => setConfirm(i) : undefined}
                   entityName="BonTravail"
                   onRefresh={load}
                   size={14}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-5xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">{modal?.id ? 'Modifier le billet' : 'Nouveau billet de temps et matériaux'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
            </div>
            <div className="p-6">
              <BTForm
                bt={modal?.id ? modal : null}
                projets={projets}
                projetIdFixed={projetIdParam}
                dbLocale={getDbLocale(modal?.id ? modal.projet_id : projetIdParam)}
                allODCPs={odcps}
                allLivrables={livrables || []}
                onSave={handleSave}
                onCancel={() => setModal(null)}
                t={t}
              />
            </div>
          </div>
        </div>
      )}

      <PostSaveChoiceModal
        open={!!postSaveModal}
        documentLabel={postSaveModal?.form?.numero ? `${postSaveModal.form.numero} — ${stripHtmlTags(postSaveModal.form.titre || '')}` : stripHtmlTags(postSaveModal?.form?.titre || '')}
        onSendEmail={() => { setEmailModal(postSaveModal?.form); setPostSaveModal(null); }}
        onSaveOnly={() => setPostSaveModal(null)}
      />

      <SharedEmailModal
        isOpen={!!emailModal}
        onClose={() => setEmailModal(null)}
        defaultSubject={`BT – ${emailModal?.numero || ''} – ${emailModal?.projet_nom || getProjetName(emailModal?.projet_id) || ''}`}
        defaultBody={`Bonjour,\n\nVeuillez trouver ci-joint le Billet de Travail ${emailModal?.numero || ''}.\n\nObjet : ${stripHtmlTags(emailModal?.titre || '')}\nProjet : ${emailModal?.projet_nom || getProjetName(emailModal?.projet_id) || '—'}\nStatut : ${emailModal?.statut || '—'}\n\nCordialement,\nInterlag Construction`}
        pdfFilename={`BT-${emailModal?.numero || 'export'}.pdf`}
        pdfUrl={emailModal?.pdf_url && !emailModal.pdf_url.startsWith('blob:') ? emailModal.pdf_url : null}
        pdfGeneratorFn={emailModal ? async () => {
          // Toujours régénérer si blob URL (non transmissible) ou pas de pdf_url
          if (!emailModal.pdf_url || emailModal.pdf_url.startsWith('blob:')) {
            const projetNom = emailModal.projet_nom || getProjetName(emailModal.projet_id);
            return await exportBTPDF(emailModal, projetNom);
          }
          // Si on a une vraie URL https, recréer quand même le doc pour l'attacher proprement
          const projetNom = emailModal.projet_nom || getProjetName(emailModal.projet_id);
          return await exportBTPDF(emailModal, projetNom);
        } : null}
        extraAttachments={(emailModal?.pieces_jointes || []).map(pj => typeof pj === 'string' ? { nom: pj, url: pj } : pj)}
        moduleName="BT"
      />

      <ConfirmDialog open={!!confirm} title={t('common.confirm_delete')} message={confirm?.titre}
        onConfirm={handleDelete} onCancel={() => setConfirm(null)} t={t} />

      {pdfViewer && (
        <InAppPdfViewer url={pdfViewer.url} item={pdfViewer.item} onClose={() => setPdfViewer(null)} />
      )}

      <SignatureModal
        open={!!signModal}
        title={`Signer — ${signModal?.numero || signModal?.titre || 'BT'}`}
        signataires={[
          { key: 'signature_employe', label: 'Employé' },
          { key: 'signature_superviseur', label: 'Superviseur' },
        ]}
        onSave={handleSign}
        onClose={() => setSignModal(null)}
      />
    </div>
  );
}