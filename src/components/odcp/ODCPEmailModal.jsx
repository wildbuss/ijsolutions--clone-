import { stripHtml } from '@/lib/utils';
import { useState, useEffect, useRef } from 'react';
import { X, Mail, Send, FileText, Upload, Lock, Search, Trash2, Loader2, CheckCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';
import RichTextEditor from '../shared/RichTextEditor';
import { buildEmailHtml } from '../../lib/emailBranding';
import { exportODCPPDF } from '../../lib/pdf/pdfODCP';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

/**
 * ODCPEmailModal — génère le PDF en arrière-plan dès l'ouverture,
 * puis attache l'URL au moment de l'envoi.
 */
export default function ODCPEmailModal({ isOpen, odcp, projetNom, onClose }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [freeEmail, setFreeEmail] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [additionalFiles, setAdditionalFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // État PDF
  const [pdfState, setPdfState] = useState('idle'); // 'idle' | 'generating' | 'ready' | 'error'
  const [pdfUrl, setPdfUrl] = useState(null);
  const [pdfFilename, setPdfFilename] = useState('document.pdf');

  const dropdownRef = useRef(null);
  const fileInputRef = useRef(null);
  const pdfAbortRef = useRef(false);

  // ── Génération PDF en arrière-plan dès l'ouverture ──
  useEffect(() => {
    if (!isOpen || !odcp) return;
    pdfAbortRef.current = false;

    // Si un pdf_url existe déjà en base → l'utiliser directement
    if (odcp.pdf_url) {
      const fname = odcp._pdfFilename || `ODCP-${odcp.numero || odcp.id?.slice(0,8) || 'export'}.pdf`;
      setPdfUrl(odcp.pdf_url);
      setPdfFilename(fname);
      setPdfState('ready');
    } else {
      // Générer en arrière-plan
      const fname = `ODCP-${odcp.numero || odcp.id?.slice(0,8) || 'export'}.pdf`;
      setPdfFilename(fname);
      setPdfState('generating');
      setPdfUrl(null);

      (async () => {
        try {
          const pdfDoc = await exportODCPPDF(odcp, projetNom);
          if (pdfAbortRef.current) return;
          const blob = pdfDoc.output('blob');
          const file = new File([blob], fname, { type: 'application/pdf' });
          const { file_url } = await base44.integrations.Core.UploadFile({ file });
          if (pdfAbortRef.current) return;
          // Persister l'URL en base pour les prochains accès
          await base44.entities.ODCP.update(odcp.id, { pdf_url: file_url }).catch(() => {});
          setPdfUrl(file_url);
          setPdfState('ready');
        } catch (e) {
          if (!pdfAbortRef.current) {
            setPdfState('error');
            console.warn('PDF generation failed:', e);
          }
        }
      })();
    }

    // Init formulaire
    setSubject(`${odcp.numero || 'ODCP'} — ${projetNom || ''}`);
    setBody(`Bonjour,\n\nVeuillez trouver ci-joint l'ordre de changement potentiel ${odcp.numero || ''} — ${stripHtml(odcp.titre || '')}.\n\nProjet : ${projetNom || '—'}\n\nCordialement,`);
    setSelectedUser(null);
    setFreeEmail('');
    setSearch('');
    setAdditionalFiles([]);
    setError('');
    setSending(false);

    return () => { pdfAbortRef.current = true; };
  }, [isOpen, odcp?.id]);

  // Charger les utilisateurs
  useEffect(() => {
    if (!isOpen) return;
    base44.entities.AzureUser.list('full_name', 500)
      .then(list => setUsers((list || []).filter(u => u.email?.includes('@'))))
      .catch(() => {});
  }, [isOpen]);

  // Pré-sélectionner le créateur
  useEffect(() => {
    if (!odcp?.cree_par || users.length === 0 || selectedUser) return;
    const match = users.find(u => u.full_name === odcp.cree_par || u.email === odcp.cree_par);
    if (match) setSelectedUser(match);
  }, [users, odcp?.cree_par]);

  // Fermer dropdown au clic extérieur
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!isOpen || !odcp) return null;

  const filteredUsers = users.filter(u => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (u.full_name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q);
  });

  const recipientEmail = selectedUser?.email || freeEmail.trim();
  const canSend = !sending && !!recipientEmail && pdfState !== 'generating';

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        setAdditionalFiles(prev => [...prev, { nom: file.name, url: file_url, size: file.size }]);
      }
    } catch { notify('Erreur lors du téléversement', 'error'); }
    finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  };

  const handleSend = async () => {
    if (!recipientEmail) { setError('Veuillez sélectionner ou saisir un destinataire.'); return; }
    setSending(true);
    setError('');
    try {
      const htmlBody = typeof buildEmailHtml === 'function' ? buildEmailHtml(body) : body.replace(/\n/g, '<br/>');

      // Construire la liste des pièces jointes
      const attachments = [
        ...(pdfUrl ? [{ nom: pdfFilename, url: pdfUrl }] : []),
        ...additionalFiles.filter(f => f?.url),
      ];

      await base44.integrations.Core.SendEmail({
        to: recipientEmail,
        subject,
        body: htmlBody,
        ...(attachments.length > 0 ? { attachments } : {}),
      });

      notify(`Courriel envoyé${attachments.length > 0 ? ` avec ${attachments.length} pièce(s) jointe(s)` : ''} !`, 'success');
      onClose();
    } catch (err) {
      setError(`Erreur lors de l'envoi : ${err.message || 'Veuillez réessayer.'}`);
    } finally {
      setSending(false);
    }
  };

  // Rendu état PDF
  const PdfStatusBadge = () => {
    if (pdfState === 'generating') return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20 mb-2">
        <Lock className="w-3.5 h-3.5 text-primary flex-shrink-0" />
        <FileText className="w-4 h-4 text-primary flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <span className="text-sm text-foreground truncate block">{pdfFilename}</span>
          <span className="flex items-center gap-1 text-xs text-amber-600">
            <Loader2 className="w-3 h-3 animate-spin" /> Génération en cours…
          </span>
        </div>
        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full flex-shrink-0">Auto</span>
      </div>
    );
    if (pdfState === 'ready') return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20 mb-2">
        <Lock className="w-3.5 h-3.5 text-primary flex-shrink-0" />
        <FileText className="w-4 h-4 text-primary flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <a href={pdfUrl} target="_blank" rel="noopener noreferrer"
            className="text-sm text-primary hover:underline truncate block">{pdfFilename}</a>
          <span className="flex items-center gap-1 text-xs text-green-600">
            <CheckCircle className="w-3 h-3" /> Prêt — sera joint à l'email
          </span>
        </div>
        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full flex-shrink-0">Auto</span>
      </div>
    );
    if (pdfState === 'error') return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 mb-2">
        <FileText className="w-4 h-4 text-red-500 flex-shrink-0" />
        <span className="text-sm text-red-700 flex-1">PDF non disponible — l'email sera envoyé sans pièce jointe</span>
      </div>
    );
    return null;
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-3 sm:p-4">
      <div className="bg-card rounded-xl shadow-2xl w-full max-w-lg max-h-[95vh] flex flex-col"
        style={{ animation: 'fadeSlideUp 0.2s ease-out' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary flex-shrink-0" />
            <div>
              <h2 className="font-semibold text-foreground text-sm sm:text-base">Envoyer l'ODCP par courriel</h2>
              {odcp.numero && <p className="text-xs text-muted-foreground">{odcp.numero}</p>}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">

          {/* Destinataire */}
          <div ref={dropdownRef} className="relative">
            <label className="block text-xs font-medium text-muted-foreground mb-1">Destinataire *</label>
            {selectedUser ? (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-primary bg-primary/5">
                <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-primary">{(selectedUser.full_name || selectedUser.email)[0].toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{selectedUser.full_name}</p>
                  <p className="text-xs text-muted-foreground truncate">{selectedUser.email}</p>
                </div>
                <button type="button" onClick={() => { setSelectedUser(null); setSearch(''); }}
                  className="p-1 rounded hover:bg-muted text-muted-foreground flex-shrink-0"><X className="w-3.5 h-3.5" /></button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input value={search} onChange={e => { setSearch(e.target.value); setShowDropdown(true); }}
                  onFocus={() => setShowDropdown(true)}
                  placeholder="Rechercher un utilisateur…" className={`${inputCls} pl-9`} />
              </div>
            )}
            {showDropdown && !selectedUser && (
              <div className="absolute z-10 w-full mt-1 bg-card border border-border rounded-xl shadow-lg max-h-48 overflow-y-auto">
                {filteredUsers.length === 0
                  ? <p className="px-3 py-3 text-sm text-muted-foreground text-center">Aucun utilisateur trouvé</p>
                  : filteredUsers.map(u => (
                    <button key={u.id} type="button"
                      onClick={() => { setSelectedUser(u); setSearch(''); setShowDropdown(false); setFreeEmail(''); }}
                      className="w-full flex items-center gap-3 px-3 py-2 hover:bg-accent text-left transition-colors">
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-primary">{(u.full_name || u.email)[0].toUpperCase()}</span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{u.full_name}</p>
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      </div>
                    </button>
                  ))
                }
                {search.includes('@') && (
                  <button type="button"
                    onClick={() => { setFreeEmail(search); setSearch(''); setShowDropdown(false); setSelectedUser(null); }}
                    className="w-full px-3 py-2 text-sm text-primary hover:bg-muted text-left border-t border-border">
                    + Utiliser "{search}"
                  </button>
                )}
              </div>
            )}
            {!selectedUser && (
              <input value={freeEmail} onChange={e => setFreeEmail(e.target.value)}
                placeholder="Ou saisir un email directement…" className={`${inputCls} mt-2`} />
            )}
          </div>

          {/* Objet */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Objet *</label>
            <input value={subject} onChange={e => setSubject(e.target.value)} className={inputCls} />
          </div>

          {/* Message */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Message</label>
            <RichTextEditor value={body} onChange={setBody} rows={5} placeholder="Rédigez votre message…" />
          </div>

          {/* Pièces jointes */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-2">Pièces jointes</label>
            <PdfStatusBadge />
            {additionalFiles.map((f, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 border border-border mb-1">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="text-sm truncate block">{f.nom}</span>
                  {f.size && <span className="text-xs text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</span>}
                </div>
                <button type="button" onClick={() => setAdditionalFiles(p => p.filter((_, j) => j !== i))}
                  className="p-1 rounded hover:bg-destructive/10 text-destructive flex-shrink-0">
                  <Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-border hover:border-primary cursor-pointer transition-colors text-xs text-muted-foreground hover:text-primary mt-1">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Téléversement…' : '+ Ajouter une pièce jointe'}
              <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} disabled={uploading} />
            </label>
          </div>

          {error && <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>}
        </div>

        {/* Footer */}
        <div className="flex flex-col sm:flex-row gap-2 px-4 sm:px-5 py-4 border-t border-border shrink-0">
          <button onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors order-2 sm:order-1">
            Annuler
          </button>
          <button onClick={handleSend} disabled={!canSend}
            className="w-full sm:w-auto sm:ml-auto flex items-center justify-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed order-1 sm:order-2">
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {sending ? 'Envoi…' : pdfState === 'generating' ? 'PDF en cours…' : 'Envoyer'}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
