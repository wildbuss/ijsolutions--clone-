import { useState, useEffect, useRef } from 'react';
import { stripHtml } from '@/lib/utils';
import { useParams, useOutletContext, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Plus, FileSignature, Search, DollarSign, Calendar, MapPin, Check, Mail, ChevronLeft } from 'lucide-react';
import SignatureModal from '../components/signature/SignatureModal';
import { CardIconBar } from '../components/pdf/CardIconBar';
import { exportODCPPDF, getODCPFilename } from '../lib/pdf/pdfODCP';
import { getOrGeneratePdfUrl } from '../lib/pdfViewHelper';
import { savePDFToDatabase } from '../lib/pdfUtils.jsx';
import { InAppPdfViewer } from '../components/pdf/InAppPdfViewer';
import ConfirmDialog from '../components/ConfirmDialog';
import ODCPForm, { STATUTS_ODCP } from '../components/odcp/ODCPForm';

import SharedEmailModal from '../components/shared/SharedEmailModal';
import PostSaveChoiceModal from '../components/shared/PostSaveChoiceModal';
import { notify } from '../lib/useNotifications';
import { logHistorique } from '../lib/historique';
import { stripHtmlTags } from '../lib/htmlUtils';

const STATUT_COLORS = {
  ebauche: 'bg-gray-100 text-gray-600',
  en_att_tarifs: 'bg-amber-100 text-amber-700',
  en_att_ne_pas_proceder: 'bg-red-100 text-red-700',
  en_att_revise: 'bg-blue-100 text-blue-700',
  approuve: 'bg-green-100 text-green-700',
};


function ODCPBadge({ statut }) {
  const s = STATUTS_ODCP.find(x => x.value === statut);
  return (
    <span className={`inline-block whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium flex-shrink-0 ${STATUT_COLORS[statut] || 'bg-gray-100 text-gray-600'}`}>
      {s?.label || statut}
    </span>
  );
}

export default function ODCP() {
  const { id: projetIdParam } = useParams();
  const { t } = useOutletContext();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [projets, setProjets] = useState([]);
  const [bts, setBts] = useState([]);
  const [dbLocales, setDbLocales] = useState([]);
  const [livrables, setLivrables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const [emailModal, setEmailModal] = useState(null);
  const [postSaveModal, setPostSaveModal] = useState(null);
  const [signModal, setSignModal] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [filterProjet, setFilterProjet] = useState(projetIdParam || '');
  const [pdfViewer, setPdfViewer] = useState(null);

  const handleEmailWithPDF = async (item) => {
    const projetNom = getProjetName(item.projet_id);
    try {
      // Recharger l'ODCP depuis la DB pour avoir les signatures fraîches (images base64)
      let fresh = item;
      try { fresh = await base44.entities.ODCP.get(item.id) || item; } catch {}
      // Fusionner: préférer les signatures fraîches si elles ont des images
      const sigsFromFresh = (fresh.signatures_securisees || []).some(s => s.image);
      const sigsFromItem  = (item.signatures_securisees || []).some(s => s.image);
      const bestSigs = sigsFromFresh
        ? fresh.signatures_securisees
        : sigsFromItem ? item.signatures_securisees : fresh.signatures_securisees || [];
      const odcpWithSigs = { ...fresh, signatures_securisees: bestSigs, projet_nom: projetNom };
      const doc = await exportODCPPDF(odcpWithSigs, projetNom);
      const filename = getODCPFilename(odcpWithSigs);
      const url = await savePDFToDatabase(doc, filename, base44.entities.ODCP, item.id, 'pdfs', { noDownload: true });
      setEmailModal({ ...odcpWithSigs, pdf_url: url || odcpWithSigs.pdf_url });
    } catch {
      setEmailModal({ ...item, projet_nom: projetNom });
    }
  };

  const handleSign = async ({ key, dataURL }) => {
    await base44.entities.ODCP.update(signModal.id, { [key]: dataURL, is_locked: true, locked_at: new Date().toISOString() });
    notify('Signature enregistrée.', 'success');
    setSignModal(null);
    load();
  };

  const loadingRef = useRef(false);

  const load = async (forceStatic = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const query = projetIdParam ? { projet_id: projetIdParam } : {};
      
      // Charger ODCP + données statiques en PARALLÈLE (pas de serialFetch lent)
      const [data, ps, dbs, allBTs, allLivr] = await Promise.all([
        base44.entities.ODCP.filter(query, '-created_date'),
        base44.entities.Projet.list('-created_date'),
        base44.entities.DbLocale.list('-created_date'),
        base44.entities.BonTravail.list('-created_date', 50),  // réduit de 100 à 50
        base44.entities.Livrable.list('-created_date', 100).catch(() => []),  // réduit de 200 à 100
      ]);
      
      setItems(data);
      setProjets(ps);
      setDbLocales(dbs);
      setBts(allBTs);
      setLivrables(allLivr || []);
    } catch (err) {
      console.error('[ODCP] Load error:', err);
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  useEffect(() => { load(); }, [projetIdParam]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') setModal('create');
  }, []);

  const getDbLocale = (projetId) => dbLocales.find(d => d.projet_id === projetId) || {};
  const getProjetName = (id) => { const p = projets.find(p => p.id === id); return p?.display_name || p?.nom || p?.name || id; };

  const sanitizeForm = (form) => {
    const lignes = (form.lignes_sommaire || []).map(l => ({
      ...l,
      quantite:      parseFloat(l.quantite) || 0,
      cout_unitaire: parseFloat(l.cout_unitaire) || 0,
      marge:         parseFloat(l.marge) || 0,
      sous_total:    parseFloat(l.sous_total) || 0,
    }));
    // Recalculer montant_base et montant_total depuis les lignes (ne pas faire confiance au form qui peut être périmé)
    const montant_base = lignes.reduce((s, l) => s + (l.sous_total || 0), 0);
    const btTotal = (form.bt_lies || []).reduce((s, b) => s + (parseFloat(b.montant) || 0), 0);
    const montant_total = montant_base + btTotal;
    // Mathis 07/05: numero = revision (source de vérité unifiée pour le numéro ODCP)
    const numero = form.revision || form.numero || '';
    // Préserver tous les champs string importants (éviter null → perte)
    const responsable_nom = form.responsable_nom || '';
    const ordre_changement_contrat_principal = form.ordre_changement_contrat_principal || '';
    const responsable = responsable_nom || form.responsable || '';
    return {
      ...form,
      lignes_sommaire: lignes,
      montant_base,
      montant_total,
      numero,
      revision: numero,
      responsable_nom,
      responsable,
      ordre_changement_contrat_principal,
      // Préserver les signatures — ne jamais laisser undefined écraser les signatures existantes
      signatures_securisees: Array.isArray(form.signatures_securisees) ? form.signatures_securisees : [],
    };
  };

  const handleSave = async (rawForm) => {
    // sanitizeForm: nettoie les lignes, synchronise numero/revision, préserve tous les champs
    const projetNom = getProjetName(rawForm.projet_id || projetIdParam);
    const projetObj = projets.find(p => p.id === (rawForm.projet_id || projetIdParam));
    const form = {
      ...sanitizeForm(rawForm),
      projet_nom:    projetNom || rawForm.projet_nom || '',
      numero_projet: projetObj?.numero_projet || projetObj?.numero || rawForm.numero_projet || '',
    };
    if (modal?.id) {
      await base44.entities.ODCP.update(modal.id, form);
      notify('ODCP mis à jour.', 'success');
      logHistorique({ document_type: 'ODCP', document_id: modal.id, document_titre: form.titre, document_numero: form.numero, action: form.statut !== modal.statut ? 'statut_change' : 'modification', ancien_statut: modal.statut, nouveau_statut: form.statut, projet_id: form.projet_id, projet_nom: projetNom });
    } else {
      const created = await base44.entities.ODCP.create(form);
      notify('ODCP créé.', 'success');
      logHistorique({ document_type: 'ODCP', document_id: created?.id || 'new', document_titre: form.titre, document_numero: form.numero, action: 'creation', projet_id: form.projet_id, projet_nom: projetNom });
    }
    setModal(null);
    load();
    setPostSaveModal({ form: { ...form, projet_nom: projetNom } });
  };


  const handleDelete = async () => {
    await base44.entities.ODCP.delete(confirm.id);
    notify(`ODCP "${stripHtml(confirm.titre || '')}" supprimé.`, 'warning');
    logHistorique({ document_type: 'ODCP', document_id: confirm.id, document_titre: confirm.titre, document_numero: confirm.numero, action: 'suppression', projet_id: confirm.projet_id, projet_nom: getProjetName(confirm.projet_id) });
    setConfirm(null);
    load();
  };

  const filtered = items.filter(i => {
    if (search && !i.titre?.toLowerCase().includes(search.toLowerCase()) && !i.numero?.toLowerCase().includes(search.toLowerCase()) && !i.contrat?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatut && i.statut !== filterStatut) return false;
    if (filterProjet && i.projet_id !== filterProjet) return false;
    return true;
  });

  const fmt = (n) => (n || 0).toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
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
          <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
            <FileSignature className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Ordres de changement potentiel</h1>
            <p className="text-xs text-muted-foreground">{filtered.length} sur {items.length} ODCP</p>
          </div>
        </div>
        <div className="sm:ml-auto flex flex-wrap gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Titre, lieu, contrat…"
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
            {STATUTS_ODCP.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <button onClick={() => setModal('create')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Nouvel ODCP
          </button>
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        {STATUTS_ODCP.map(s => {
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

      {/* Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-40 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-12 text-center">
          <FileSignature className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm mb-4">{search ? 'Aucun résultat.' : 'Aucun ODCP. Créez le premier.'}</p>
          {!search && (
            <button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2 mx-auto">
              <Plus className="w-4 h-4" /> Nouvel ODCP
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
          {filtered.map(item => (
            <div key={item.id} className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-md transition-shadow">
              <div className="p-4 flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center flex-shrink-0">
                  <FileSignature className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-foreground leading-tight truncate">{stripHtml(item.titre)}</div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {item.numero && (
                        <span className="px-2 py-0.5 text-xs font-mono font-semibold rounded-full bg-orange-100 text-orange-700 border border-orange-200 whitespace-nowrap">
                          {item.numero}
                        </span>
                      )}
                      <ODCPBadge statut={item.statut || 'ebauche'} />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    {item.lieu && <span className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="w-3 h-3" />{item.lieu}</span>}
                    {item.contrat && <span className="text-xs text-muted-foreground">{item.contrat}</span>}
                  </div>
                </div>
              </div>
              <div className="px-4 py-2 bg-muted/30 border-t border-b border-border flex flex-wrap gap-3 text-xs text-muted-foreground">
                {item.numero_revision && <span>Rév. #{item.numero_revision}</span>}
                {item.a_destinataire && <span>À : {item.a_destinataire}</span>}
                {item.de_expediteur && <span>De : {item.de_expediteur}</span>}
                {item.date_soumission && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{item.date_soumission}</span>}
                {!projetIdParam && <span>{getProjetName(item.projet_id)}</span>}
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-primary" />
                  <span className="font-bold text-primary text-sm">{fmt(item.montant_total)}</span>
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  <CardIconBar
                    item={item}
                    onView={async (i) => {
                      const url = await getOrGeneratePdfUrl('ODCP', i.id, i.pdf_url, (v) => setPdfViewer(v), i);
                      if (url && typeof url === 'string') setPdfViewer({ url, item: i });
                    }}
                    onEmail={(i) => handleEmailWithPDF(i)}
                    onSign={(i) => setSignModal(i)}
                    onEdit={!item.is_locked ? async (i) => {
                      // Charger l'objet complet depuis DB avant d'ouvrir le form
                      // → garantit que tous les champs (responsable_nom, etc.) sont présents
                      try {
                        const full = await base44.entities.ODCP.get(i.id);
                        setModal(full || i);
                      } catch { setModal(i); }
                    } : undefined}
                    onDelete={!item.is_locked ? (i) => setConfirm(i) : undefined}
                    entityName="ODCP"
                    onRefresh={load}
                    size={14}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal formulaire */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-4xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">{modal?.id ? 'Modifier ODCP' : 'Nouvel ODCP'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
            </div>
            <div className="p-6">
              <ODCPForm
                odcp={modal?.id ? modal : null}
                projets={projets}
                projetIdFixed={projetIdParam}
                dbLocale={getDbLocale(modal?.id ? modal.projet_id : projetIdParam)}
                allBTs={bts}
                allLivrables={livrables}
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
        onSendEmail={async () => {
          const f = postSaveModal?.form;
          if (!f) { setPostSaveModal(null); return; }
          // Générer le PDF avec les données locales fraîches (juste sauvegardées)
          const projetNom = f.projet_nom || getProjetName(f.projet_id);
          try {
            const doc = await exportODCPPDF({ ...f, projet_nom: projetNom }, projetNom);
            const filename = getODCPFilename(f);
            // Sauvegarder le PDF en DB si on a un id (update)
            let url = null;
            if (f.id) {
              url = await savePDFToDatabase(doc, filename, base44.entities.ODCP, f.id, 'pdfs', { noDownload: true });
            }
            setEmailModal({ ...f, projet_nom: projetNom, pdf_url: url || f.pdf_url });
          } catch {
            setEmailModal({ ...f, projet_nom: projetNom });
          }
          setPostSaveModal(null);
        }}
        onSaveOnly={() => setPostSaveModal(null)}
      />
      <SharedEmailModal
        isOpen={!!emailModal}
        onClose={() => setEmailModal(null)}
        defaultSubject={`Ordre de changement potentiel ${emailModal?.numero || emailModal?.revision || ''} — ${emailModal?.projet_nom || getProjetName(emailModal?.projet_id)}`}
        defaultBody={`Bonjour,\n\nVeuillez trouver ci-joint l'ordre de changement potentiel ${emailModal?.numero || emailModal?.revision || ''}.\n\nObjet : ${stripHtmlTags(emailModal?.titre || '')}\nProjet : ${emailModal?.projet_nom || getProjetName(emailModal?.projet_id) || '—'}\nDate d'échéance : ${emailModal?.date_echeance || '—'}\n\nCordialement,\nInterlag Construction`}
        pdfFilename={emailModal ? getODCPFilename(emailModal) : 'ODCP.pdf'}
        pdfUrl={emailModal?.pdf_url && !emailModal.pdf_url?.startsWith('blob:') ? emailModal.pdf_url : null}
                pdfGeneratorFn={emailModal ? async () => exportODCPPDF(emailModal, emailModal.projet_nom || '', emailModal.numero_projet || '') : null}
        extraAttachments={emailModal?.pieces_jointes || []}
        moduleName="ODCP"
      />

      <ConfirmDialog open={!!confirm} title={t('common.confirm_delete')} message={confirm?.titre}
        onConfirm={handleDelete} onCancel={() => setConfirm(null)} t={t} />

      {pdfViewer && (
        <InAppPdfViewer url={pdfViewer.url} item={pdfViewer.item} onClose={() => setPdfViewer(null)} />
      )}

      <SignatureModal
        open={!!signModal}
        title={`Signer — ${signModal?.numero || signModal?.titre || 'ODCP'}`}
        signataires={[
          { key: 'signature_soumis', label: 'Soumis par' },
          { key: 'signature_approuve', label: 'Approuvé par' },
        ]}
        onSave={handleSign}
        onClose={() => setSignModal(null)}
      />
    </div>
  );
}