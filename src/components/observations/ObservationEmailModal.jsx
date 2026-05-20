import { useState, useEffect, useRef } from 'react';
import { X, Mail, Send, FileText, Upload } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';
import { exportObservationPDF } from '../../lib/pdf/pdfObservation';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

function RichTextEditor({ value, onChange, placeholder = '' }) {
  const ref = useRef(null);
  const [init, setInit] = useState(false);
  useEffect(() => {
    if (ref.current && !init) { ref.current.innerHTML = value || ''; setInit(true); }
  }, []);
  const exec = (cmd) => { document.execCommand(cmd, false, null); ref.current?.focus(); };
  return (
    <div className="border border-input rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-ring">
      <div className="flex items-center gap-1 px-2 py-1.5 bg-muted/30 border-b border-border flex-wrap">
        {[['G','bold','font-bold'],['I','italic','italic'],['S','underline','underline'],['≡','insertUnorderedList',''],['1.','insertOrderedList','']].map(([label, cmd, style]) => (
          <button key={cmd} type="button" onMouseDown={e => { e.preventDefault(); exec(cmd); }}
            className={`px-2 py-1 rounded text-xs hover:bg-muted transition-colors text-muted-foreground hover:text-foreground ${style}`}>
            {label}
          </button>
        ))}
      </div>
      <div ref={ref} contentEditable suppressContentEditableWarning
        onInput={() => onChange(ref.current?.innerHTML || '')}
        data-placeholder={placeholder}
        style={{ minHeight: '6rem' }}
        className="px-3 py-2 text-sm bg-background focus:outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-muted-foreground/50"
      />
    </div>
  );
}

/**
 * Props:
 *  - observation: objet Observation sauvegardé
 *  - projetNom: string
 *  - onClose: fn
 *  - autoSend: bool — si true, envoyer silencieusement à la distribution sans ouvrir la modale
 */
export default function ObservationEmailModal({ observation, projetNom = '', onClose, additionalRecipients = [] }) {
  const [users, setUsers] = useState([]);
  const [extraTo, setExtraTo] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [extraAttachments, setExtraAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);

  // Destinataires = distribution + additionalRecipients, dédupliqués
  const distributionEmails = [...new Set([...(observation?.distribution || []), ...additionalRecipients])];

  useEffect(() => {
    base44.entities.User.list().then(setUsers).catch(() => {});
    const date = observation?.date_observation || new Date().toISOString().slice(0, 10);
    const projet = projetNom || 'Projet';
    setSubject(`Observation SSTE — ${projet} — ${date}`);
    setMessage(`Bonjour,\n\nVeuillez trouver ci-joint l'Observation SSTE ${observation?.numero || ''} — ${observation?.titre || ''}.\n\nCordialement,`);
  }, [observation, projetNom]);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    for (const file of files) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setExtraAttachments(prev => [...prev, { nom: file.name, url: file_url, taille: file.size }]);
    }
    setUploading(false);
  };

  const removeExtra = (i) => setExtraAttachments(prev => prev.filter((_, idx) => idx !== i));

  const buildBody = () => {
    const plain = message.replace(/\n/g, '<br/>');
    return `
      <p>${plain}</p>
      <hr style="margin:12px 0"/>
      <table style="font-size:13px;border-collapse:collapse">
        <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Observation</td><td style="padding:3px 8px">${observation?.titre || ''}</td></tr>
        <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Numéro</td><td style="padding:3px 8px">${observation?.numero || ''}</td></tr>
        <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Statut</td><td style="padding:3px 8px">${observation?.statut === 'initie' ? 'Initié' : 'Fermé'}</td></tr>
        <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Priorité</td><td style="padding:3px 8px">${observation?.priorite || ''}</td></tr>
        <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Date</td><td style="padding:3px 8px">${observation?.date_observation || ''}</td></tr>
        <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Lieu</td><td style="padding:3px 8px">${observation?.lieu || ''}</td></tr>
        <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Entreprise</td><td style="padding:3px 8px">${observation?.entreprise || ''}</td></tr>
      </table>
    `;
  };

  const handleSend = async () => {
    const allTo = [...distributionEmails];
    if (extraTo.trim()) allTo.push(extraTo.trim());
    if (allTo.length === 0) { notify('Aucun destinataire sélectionné.', 'warning'); return; }
    setSending(true);
    const body = buildBody();
    for (const toEmail of allTo) {
      await base44.integrations.Core.SendEmail({ to: toEmail, subject, body });
    }
    notify(`Courriel envoyé à ${allTo.length} destinataire(s) !`, 'success');
    onClose();
    setSending(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            <h2 className="font-semibold text-foreground">Envoyer par courriel</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Destinataires de la distribution */}
          {distributionEmails.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Destinataires (distribution)</label>
              <div className="flex flex-wrap gap-1.5">
                {distributionEmails.map(email => {
                  const u = users.find(x => x.email === email);
                  return (
                    <span key={email} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-medium border border-teal-200">
                      {u?.full_name || email}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Destinataire supplémentaire */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Ajouter un destinataire</label>
            <select value={extraTo} onChange={e => setExtraTo(e.target.value)} className={inputCls}>
              <option value="">Sélectionner…</option>
              {users.filter(u => !distributionEmails.includes(u.email)).map(u => (
                <option key={u.id} value={u.email}>{u.full_name || u.email} ({u.email})</option>
              ))}
            </select>
          </div>

          {/* Objet */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Objet</label>
            <input value={subject} onChange={e => setSubject(e.target.value)} className={inputCls} />
          </div>

          {/* Message */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Message</label>
            <RichTextEditor value={message} onChange={setMessage} placeholder="Rédigez votre message…" />
          </div>

          {/* Pièces jointes */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-2">Pièces jointes</label>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20 mb-2">
              <FileText className="w-4 h-4 text-primary flex-shrink-0" />
              <span className="text-sm text-foreground flex-1 truncate">
                Observation-{observation?.numero || 'export'}.pdf
              </span>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">Auto</span>
            </div>
            {extraAttachments.map((pj, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 mb-1">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm flex-1 truncate">{pj.nom}</span>
                {pj.taille && <span className="text-xs text-muted-foreground">{(pj.taille / 1024).toFixed(1)} KB</span>}
                <button type="button" onClick={() => removeExtra(i)} className="p-1 rounded hover:bg-destructive/10 text-destructive"><X className="w-3.5 h-3.5" /></button>
              </div>
            ))}
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-border hover:border-primary cursor-pointer transition-colors text-xs text-muted-foreground hover:text-primary mt-1">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Envoi…' : '+ Ajouter une pièce jointe'}
              <input type="file" multiple className="hidden" onChange={handleFileUpload} disabled={uploading} />
            </label>
          </div>
        </div>

        <div className="flex gap-2 px-5 py-4 border-t border-border justify-end sticky bottom-0 bg-card">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
          <button onClick={handleSend} disabled={sending}
            className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium disabled:opacity-60">
            <Send className="w-4 h-4" />
            {sending ? 'Envoi…' : `Envoyer${distributionEmails.length > 0 ? ` (${distributionEmails.length + (extraTo ? 1 : 0)})` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}