import { useState, useEffect, useRef } from 'react';
import { stripHtml } from '@/lib/utils';
import { serialFetch } from '../lib/apiQueue';
import { useParams, useOutletContext, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Plus, Search, CalendarCheck, Download, Send, Edit2, Trash2, Eye, ChevronLeft } from 'lucide-react';
import { InAppPdfViewer } from '../components/pdf/InAppPdfViewer';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import ReunionForm from '../components/reunions/ReunionForm';
import ReunionCard from '../components/reunions/ReunionCard';
import { exportReunionPDF } from '../lib/pdf/pdfReunion';
import { getOrGeneratePdfUrl } from '../lib/pdfViewHelper';
import { savePDFToDatabase } from '../lib/pdfUtils.jsx';
import { notify } from '../lib/useNotifications';
import { logHistorique } from '../lib/historique';
import SharedEmailModal from '../components/shared/SharedEmailModal';
import PostSaveChoiceModal from '../components/shared/PostSaveChoiceModal';
import { useApp } from '@/lib/AppContext';
import { stripHtmlTags } from '../lib/htmlUtils';
import { sanitizeForm } from '../lib/sanitizeForm';

export default function Reunions() {
  const { id: projetIdParam } = useParams();
  const { t } = useOutletContext();
  const navigate = useNavigate();
  const { projects: contextProjects } = useApp();
  const [items, setItems] = useState([]);
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [emailModal, setEmailModal] = useState(null);
  const [postSaveModal, setPostSaveModal] = useState(null);
  const [pdfViewer, setPdfViewer] = useState(null);
  const [search, setSearch] = useState('');
  const [filterProjet, setFilterProjet] = useState(projetIdParam || '');

  const loadingRef = useRef(false);

  const load = async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const query = projetIdParam ? { projet_id: projetIdParam } : {};
      const fns = [() => base44.entities.Reunion.filter(query, '-created_date')];
      if (contextProjects.length === 0) fns.push(() => base44.entities.Projet.list('-created_date'));
      const [data, ps] = await serialFetch(fns);
      setItems(data || []);
      if (ps) setProjets(ps || []);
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

  const getProjetName = (id) => {
    const p = (contextProjects.length > 0 ? contextProjects : projets).find(p => p.id === id);
    return p?.display_name || p?.nom || p?.name || '';
  };

  const handleSave = async (rawForm) => {
    const form = sanitizeForm(rawForm);
    const projetNom = getProjetName(form.projet_id || projetIdParam);
    let saved;
    if (modal?.id) {
      saved = await base44.entities.Reunion.update(modal.id, form);
      notify('Réunion mise à jour.', 'success');
      logHistorique({ document_type: 'Reunion', document_id: modal.id, document_titre: form.titre, document_numero: form.numero, action: 'modification', projet_id: form.projet_id, projet_nom: projetNom });
    } else {
      saved = await base44.entities.Reunion.create(form);
      notify('Réunion créée.', 'success');
      logHistorique({ document_type: 'Reunion', document_id: saved?.id || 'new', document_titre: form.titre, document_numero: form.numero, action: 'creation', projet_id: form.projet_id, projet_nom: projetNom });
    }

    // Auto-generate PDF and store URL (no download)
    if (saved?.id) {
      try {
        const doc = await exportReunionPDF({ ...form, id: saved.id }, projetNom);
        const filename = `REUNION-${form.revision || form.numero || saved.id?.slice(0, 8)}.pdf`;
        await savePDFToDatabase(doc, filename, base44.entities.Reunion, saved.id, 'pdfs', { noDownload: true });
      } catch (e) {
        // PDF generation non-blocking
      }
    }

    setModal(null);
    load();
    setPostSaveModal({ item: { ...form, id: saved?.id || modal?.id, projet_nom: projetNom } });
  };

  const handleDelete = async () => {
    await base44.entities.Reunion.delete(confirm.id);
    notify(`Réunion "${stripHtml(confirm.titre.titre)}" supprimée.`, 'warning');
    logHistorique({ document_type: 'Reunion', document_id: confirm.id, document_titre: confirm.titre, document_numero: confirm.numero, action: 'suppression', projet_id: confirm.projet_id, projet_nom: getProjetName(confirm.projet_id) });
    setConfirm(null);
    load();
  };

  const handleDownloadPDF = async (formData) => {
    const item = modal?.id ? { ...formData, id: modal.id } : formData;
    const projetNom = getProjetName(item.projet_id || projetIdParam);
    const doc = await exportReunionPDF(item, projetNom);
    const filename = `REUNION-${item.revision || item.numero || 'export'}.pdf`;
    doc.save(filename);
    notify('PDF téléchargé !', 'success');
  };

  const handleEmailWithPDF = async (item) => {
    const projetNom = getProjetName(item.projet_id || projetIdParam);
    const participantEmails = (item.participants || []).map(p => p.email).filter(Boolean);
    try {
      const doc = await exportReunionPDF(item, projetNom);
      const filename = `REUNION-${item.revision || item.numero || item.id?.slice(0, 8)}.pdf`;
      const url = await savePDFToDatabase(doc, filename, base44.entities.Reunion, item.id, 'pdfs', { noDownload: true });
      setEmailModal({ ...item, _participantEmails: participantEmails, _projetNom: projetNom, pdf_url: url || item.pdf_url });
      load();
    } catch {
      setEmailModal({ ...item, _participantEmails: participantEmails, _projetNom: projetNom });
    }
  };

  const handleEmailModal = async (formData) => {
    // Auto-save first if new
    if (!modal?.id) {
      notify('Sauvegarde en cours avant envoi…', 'info');
      await handleSave(formData);
    }
    const projetNom = getProjetName(formData.projet_id || projetIdParam);
    const participantEmails = (formData.participants || []).map(p => p.email).filter(Boolean);
    setEmailModal({
      ...formData,
      _participantEmails: participantEmails,
      _projetNom: projetNom,
    });
  };

  const filtered = items.filter(i => {
    if (search && !i.titre?.toLowerCase().includes(search.toLowerCase()) && !(i.numero || '').toLowerCase().includes(search.toLowerCase())) return false;
    if (filterProjet && i.projet_id !== filterProjet) return false;
    return true;
  });

  const allProjets = contextProjects.length > 0 ? contextProjects : projets;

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
          <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Réunions</h1>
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
            <select value={filterProjet} onChange={e => setFilterProjet(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="">Tous les projets</option>
              {allProjets.map(p => <option key={p.id} value={p.id}>{p.display_name || p.nom || p.name}</option>)}
            </select>
          )}
          <button onClick={() => setModal('create')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" /> Nouvelle réunion
          </button>
        </div>
      </div>

      {/* Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-36 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState message={search ? 'Aucun résultat.' : 'Aucune réunion. Créez la première.'}
          action={!search && (
            <button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2">
              <Plus className="w-4 h-4" /> Nouvelle réunion
            </button>
          )} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(item => (
            <ReunionCard
              key={item.id}
              item={item}
              projetName={!projetIdParam ? getProjetName(item.projet_id) : ''}
              onEdit={async (i) => {
                      // FIX: charger objet complet avant ouverture — garantit signatures+révision présents
                      try { const full = await base44.entities.Reunion.get(i.id); setModal(full || i); }
                      catch { setModal(i); }
                    }}
              onDelete={(i) => setConfirm(i)}
              onView={async (i) => {
                const url = await getOrGeneratePdfUrl('Reunion', i.id, i.pdf_url || '', (v) => setPdfViewer(v), i);
                if (url && typeof url === 'string') setPdfViewer({ url, item: i });
              }}
              onRefresh={load}
              onEmail={(i) => handleEmailWithPDF(i)}
            />
          ))}
        </div>
      )}

      {/* Modal formulaire */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-3xl my-4">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h2 className="font-semibold text-foreground">{modal?.id ? 'Modifier réunion' : 'Nouvelle réunion'}</h2>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">✕</button>
            </div>
            <div className="p-6">
              <ReunionForm
                reunion={modal?.id ? modal : null}
                projets={projets}
                projetIdFixed={projetIdParam}
                onSave={handleSave}
                onCancel={() => setModal(null)}
                onDownloadPDF={handleDownloadPDF}
                onEmail={handleEmailModal}
                t={t}
              />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog open={!!confirm} title="Supprimer cette réunion ?" message={confirm?.titre}
        onConfirm={handleDelete} onCancel={() => setConfirm(null)} t={t} />

      <PostSaveChoiceModal
        open={!!postSaveModal}
        documentLabel={postSaveModal?.item?.revision
          ? `${postSaveModal.item.revision} — ${stripHtmlTags(postSaveModal.item.titre || '')}`
          : stripHtmlTags(postSaveModal?.item?.titre || '')}
        onSendEmail={() => { setEmailModal(postSaveModal?.item); setPostSaveModal(null); }}
        onSaveOnly={() => setPostSaveModal(null)}
      />

      <SharedEmailModal
        isOpen={!!emailModal}
        onClose={() => setEmailModal(null)}
        defaultRecipients={emailModal?._participantEmails || []}
        defaultSubject={emailModal ? `${stripHtmlTags(emailModal.titre || '')}${emailModal.revision || emailModal.numero ? ' — ' + (emailModal.revision || emailModal.numero) : ''}${emailModal.projet_nom || emailModal._projetNom ? ' — ' + (emailModal.projet_nom || emailModal._projetNom) : ''}` : ''}
        defaultBody={`Bonjour,\n\nVeuillez trouver ci-joint le procès-verbal de la réunion${emailModal?.date_reunion ? ' du ' + emailModal.date_reunion : ''}.\n\nObjet : ${stripHtmlTags(emailModal?.titre || '')}\n\nCordialement,\nInterlag Construction`}
        pdfFilename={`REUNION-${emailModal?.revision || emailModal?.numero || 'export'}.pdf`}
        pdfUrl={emailModal?.pdf_url && !emailModal.pdf_url?.startsWith('blob:') ? emailModal.pdf_url : null}
        pdfGeneratorFn={emailModal ? async () => exportReunionPDF(emailModal, emailModal.projet_nom || '', emailModal.numero_projet || '') : null}
        extraAttachments={emailModal?.pieces_jointes || []}
        moduleName="Réunion"
      />

      {pdfViewer && (
        <InAppPdfViewer url={pdfViewer.url} item={pdfViewer.item} onClose={() => setPdfViewer(null)} />
      )}
    </div>
  );
}