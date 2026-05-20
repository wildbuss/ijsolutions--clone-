import { useState, useEffect, useRef } from 'react';
import { X, Mail, Send, FileText, Upload, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';
import RichTextEditor from './RichTextEditor';
import { buildEmailHtml } from '../../lib/emailBranding';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/40 transition";

/**
 * SharedEmailModal — génère le PDF à l'ouverture (comme ODCPEmailModal),
 * l'uploade dans Azure Blob, puis l'attache à l'email.
 */
export default function SharedEmailModal({
  isOpen, onClose,
  defaultTo = '',
  defaultRecipients = [],
  defaultSubject = '',
  defaultBody = '',
  pdfFilename = 'document.pdf',
  pdfBlob = null,
  pdfUrl = null,
  pdfGeneratorFn = null,
  extraAttachments = [],
  moduleName = '',
}) {
  const [users, setUsers] = useState([]);
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [freeEmail, setFreeEmail] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [additionalFiles, setAdditionalFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // État PDF — généré en arrière-plan dès l'ouverture
  const [pdfState, setPdfState] = useState('idle'); // idle | generating | ready | error
  const [resolvedPdfUrl, setResolvedPdfUrl] = useState(null);
  const [resolvedPdfFilename, setResolvedPdfFilename] = useState(pdfFilename);
  const abortRef = useRef(false);
  const fileInputRef = useRef(null);

  // Charger les utilisateurs + initialiser les champs à l'ouverture
  useEffect(() => {
    if (!isOpen) return;
    abortRef.current = false;
    setError('');
    setAdditionalFiles([]);
    setSubject(defaultSubject || '');
    setBody(defaultBody || '');
    setResolvedPdfUrl(null);
    setPdfState('idle');

    Promise.all([
      base44.entities.AzureUser.list().catch(() => []),
      base44.entities.AzureUser.list('-created_date', 200).catch(() => []),
    ]).then(([b44users, azureUsers]) => {
      const emailsSeen = new Set(b44users.map(u => u.email).filter(Boolean));
      const azureExtra = azureUsers.filter(u => u.email && !emailsSeen.has(u.email))
        .map(u => ({ id: u.id, email: u.email, full_name: u.full_name || u.email }));
      setUsers([...b44users, ...azureExtra]);
      const fromRecipients = defaultRecipients.filter(Boolean);
      const fromTo = defaultTo ? defaultTo.split(',').map(e => e.trim()).filter(Boolean) : [];
      const all = [...new Set([...fromRecipients, ...fromTo])];
      if (all.length > 0) setSelectedEmails(all);
    });

    // Générer/uploader le PDF dès l'ouverture
    generateAndUploadPdf();

    return () => { abortRef.current = true; };
  }, [isOpen]);

  const generateAndUploadPdf = async () => {
    // TOUJOURS régénérer via pdfGeneratorFn pour avoir le dernier formatage
    // pdfUrl de la DB n'est utilisé que comme fallback si aucune fn disponible
    if (!pdfGeneratorFn && !pdfBlob) {
      // Pas de générateur → utiliser l'URL existante si disponible
      if (pdfUrl && !pdfUrl.startsWith('blob:')) {
        setResolvedPdfUrl(pdfUrl);
        setResolvedPdfFilename(pdfFilename);
        setPdfState('ready');
      } else {
        setPdfState('idle');
      }
      return;
    }

    setPdfState('generating');
    try {
      let blob = pdfBlob;
      if (!blob && pdfGeneratorFn) {
        const doc = await pdfGeneratorFn();
        if (abortRef.current) return;
        blob = doc.output('blob');
      }
      if (!blob) throw new Error('PDF vide');

      const fname = pdfFilename;
      const file = new File([blob], fname, { type: 'application/pdf' });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      if (abortRef.current) return;

      setResolvedPdfUrl(file_url);
      setResolvedPdfFilename(fname);
      setPdfState('ready');
    } catch (e) {
      if (!abortRef.current) {
        console.error('[SharedEmailModal] PDF generation error:', e);
        // Fallback: utiliser l'URL existante si disponible
        if (pdfUrl && !pdfUrl.startsWith('blob:')) {
          setResolvedPdfUrl(pdfUrl);
          setResolvedPdfFilename(pdfFilename);
          setPdfState('ready');
        } else {
          setPdfState('error');
        }
      }
    }
  };

  if (!isOpen) return null;

  const toggleEmail = (email) => {
    setSelectedEmails(prev => prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]);
  };

  const allRecipients = [...new Set([
    ...selectedEmails,
    ...(freeEmail.trim() ? freeEmail.split(',').map(e => e.trim()).filter(Boolean) : []),
  ])];

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    for (const file of files) {
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        setAdditionalFiles(prev => [...prev, { nom: file.name, url: file_url }]);
      } catch {}
    }
    setUploading(false);
  };

  const handleSend = async () => {
    if (allRecipients.length === 0) { setError('Veuillez saisir au moins un destinataire.'); return; }
    setSending(true);
    setError('');
    try {
      // Construire la liste des pièces jointes
      const mainAttachment = resolvedPdfUrl ? { nom: resolvedPdfFilename, url: resolvedPdfUrl } : null;
      const allAttachments = [
        ...(mainAttachment ? [mainAttachment] : []),
        ...extraAttachments.filter(a => a?.url),
        ...additionalFiles.filter(a => a?.url),
      ];

      // Corps HTML — fallback si RichTextEditor retourne du HTML vide
      const isEmptyHtml = !body || body.replace(/<p><\/p>/g,'').replace(/<p><br[^>]*><\/p>/g,'').trim() === '';
      const effectiveBody = isEmptyHtml ? (defaultBody || '') : body;

      // Ajouter le lien PDF dans le corps si disponible
      let finalBody = effectiveBody;
      if (resolvedPdfUrl) {
        const isHtml = /<[a-z][\s\S]*>/i.test(finalBody);
        if (isHtml) {
          finalBody += `<p style="margin-top:16px;">📎 <strong>Document PDF :</strong> <a href="${resolvedPdfUrl}" style="color:#ea580c;">${resolvedPdfFilename}</a></p>`;
        } else {
          finalBody += `\n\n📎 Document PDF : ${resolvedPdfUrl}`;
        }
      }
      const htmlBody = buildEmailHtml(finalBody);

      for (const to of allRecipients) {
        await base44.integrations.Core.SendEmail({
          to,
          subject,
          body: htmlBody,
          ...(cc ? { cc } : {}),
          ...(allAttachments.length > 0 ? { attachments: allAttachments } : {}),
        });
      }

      notify(`Courriel envoyé à ${allRecipients.length} destinataire(s) avec ${allAttachments.length} pièce(s) jointe(s) !`, 'success');
      onClose();
    } catch (err) {
      const errMsg = err?.message || err?.error || 'Veuillez réessayer.';
      setError(`Erreur lors de l'envoi : ${errMsg}`);
      console.error('[SharedEmailModal] handleSend error:', err);
    } finally {
      setSending(false);
    }
  };

  const canSend = !sending && allRecipients.length > 0 && pdfState !== 'generating';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-background rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            <h2 className="font-semibold text-base text-foreground">
              Envoyer par courriel {moduleName ? `— ${moduleName}` : ''}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted transition"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-4 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Statut PDF */}
          <div className="flex items-center gap-2 p-3 rounded-lg border border-border bg-muted/30 text-sm">
            {pdfState === 'generating' && <><Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" /><span className="text-muted-foreground">Génération du PDF…</span></>}
            {pdfState === 'ready' && (
              <>
                <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                <a href={resolvedPdfUrl} target="_blank" rel="noopener noreferrer"
                   className="text-primary hover:underline truncate">{resolvedPdfFilename}</a>
              </>
            )}
            {pdfState === 'error' && <><AlertCircle className="w-4 h-4 text-destructive shrink-0" /><span className="text-destructive text-sm">Erreur génération PDF — l'email sera envoyé sans pièce jointe</span></>}
            {pdfState === 'idle' && <><FileText className="w-4 h-4 text-muted-foreground shrink-0" /><span className="text-muted-foreground">Aucun PDF configuré</span></>}
          </div>

          {/* Destinataires */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Destinataires</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {users.map(u => (
                <button key={u.email} onClick={() => toggleEmail(u.email)}
                  className={`px-2 py-0.5 rounded-full text-xs border transition ${selectedEmails.includes(u.email) ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-foreground hover:bg-muted'}`}>
                  {u.full_name || u.email}
                </button>
              ))}
            </div>
            <input value={freeEmail} onChange={e => setFreeEmail(e.target.value)}
              placeholder="Autre adresse courriel (séparées par virgule)"
              className={inputCls} />
          </div>

          {/* CC */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">CC</label>
            <input value={cc} onChange={e => setCc(e.target.value)} placeholder="cc@exemple.com" className={inputCls} />
          </div>

          {/* Sujet */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Sujet</label>
            <input value={subject} onChange={e => setSubject(e.target.value)} className={inputCls} />
          </div>

          {/* Corps */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Message</label>
            <RichTextEditor value={body} onChange={setBody} rows={5} placeholder="Rédigez votre message…" />
          </div>

          {/* Pièces jointes supplémentaires */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Pièces jointes supplémentaires</label>
            {extraAttachments.filter(a => a?.url).length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {extraAttachments.filter(a => a?.url).map((a, i) => (
                  <span key={i} className="px-2 py-0.5 rounded-full bg-muted text-xs text-muted-foreground border border-border">
                    📎 {a.nom || a.url?.split('/').pop()}
                  </span>
                ))}
              </div>
            )}
            <button onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-dashed border-border hover:bg-muted transition text-muted-foreground"
              disabled={uploading}>
              <Upload className="w-3 h-3" />
              {uploading ? 'Téléversement…' : '+ Ajouter une pièce jointe'}
            </button>
            <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileUpload} disabled={uploading} />
            {additionalFiles.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {additionalFiles.map((f, i) => (
                  <span key={i} className="px-2 py-0.5 rounded-full bg-primary/10 text-xs text-primary border border-primary/20">
                    📎 {f.nom}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 p-4 border-t border-border">
          <button onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition">
            Annuler
          </button>
          <button onClick={handleSend} disabled={!canSend}
            className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition">
            {sending ? <><Loader2 className="w-4 h-4 animate-spin" />Envoi…</> : pdfState === 'generating' ? <><Loader2 className="w-4 h-4 animate-spin" />PDF en cours…</> : <><Send className="w-4 h-4" />Envoyer</>}
          </button>
        </div>
      </div>
    </div>
  );
}
