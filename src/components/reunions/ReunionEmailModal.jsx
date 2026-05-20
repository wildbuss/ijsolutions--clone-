import { stripHtml } from '@/lib/utils';
import { useState, useEffect, useRef } from 'react';
import { X, Mail, Send, FileText, Upload } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

function RichTextEditor({ value, onChange, placeholder = '' }) {
  const ref = useRef(null);
  const [init, setInit] = useState(false);
  useEffect(() => { if (ref.current && !init) { ref.current.innerHTML = value || ''; setInit(true); } }, []);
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

export default function ReunionEmailModal({ reunion, projetNom = '', onClose }) {
  const [users, setUsers] = useState([]);
  const [selectedTo, setSelectedTo] = useState([]);
  const [extraTo, setExtraTo] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [extraAttachments, setExtraAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    base44.entities.User.list().then(setUsers).catch(() => {});
    const date = reunion?.date_heure ? new Date(reunion.date_heure).toLocaleDateString('fr-CA') : new Date().toLocaleDateString('fr-CA');
    setSubject(`Réunion ${reunion?.numero || ''} — ${projetNom || 'Projet'} — ${date}`);
    setMessage(`Bonjour,\n\nVeuillez trouver ci-joint le procès-verbal de la réunion ${reunion?.numero || ''} — ${stripHtml(reunion?.titre || '')}.\n\nCordialement,`);
    // Pré-sélectionner les participants qui ont un email
    const participantEmails = (reunion?.participants || []).filter(p => p.email).map(p => p.email);
    setSelectedTo([...new Set(participantEmails)]);
  }, [reunion, projetNom]);

  const toggleRecipient = (email) => {
    setSelectedTo(prev => prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]);
  };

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

  const allRecipients = [...new Set([...selectedTo, ...(extraTo.trim() ? [extraTo.trim()] : [])])];

  const buildBody = () => `
    <p>${message.replace(/\n/g, '<br/>')}</p>
    <hr style="margin:12px 0"/>
    <table style="font-size:13px;border-collapse:collapse">
      <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Réunion</td><td style="padding:3px 8px">${stripHtml(reunion?.titre || '')}</td></tr>
      <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Numéro</td><td style="padding:3px 8px">${reunion?.numero || ''}</td></tr>
      <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Date</td><td style="padding:3px 8px">${reunion?.date_heure ? new Date(reunion.date_heure).toLocaleString('fr-CA') : ''}</td></tr>
      <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Lieu</td><td style="padding:3px 8px">${reunion?.lieu || ''}</td></tr>
      <tr><td style="padding:3px 8px;color:#64748b;font-weight:600">Projet</td><td style="padding:3px 8px">${projetNom}</td></tr>
    </table>
  `;

  const handleSend = async () => {
    if (allRecipients.length === 0) { notify('Aucun destinataire sélectionné.', 'warning'); return; }
    setSending(true);
    const body = buildBody();
    for (const toEmail of allRecipients) {
      await base44.integrations.Core.SendEmail({ to: toEmail, subject, body });
    }
    notify(`Courriel envoyé à ${allRecipients.length} destinataire(s) !`, 'success');
    onClose();
    setSending(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            <h2 className="font-semibold text-foreground">Envoyer le procès-verbal</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-5 space-y-4">
          {/* Destinataires participants */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Destinataires (participants)</label>
            <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border border-input bg-background min-h-10 max-h-32 overflow-y-auto">
              {users.filter(u => (reunion?.participants || []).some(p => p.email === u.email || p.user_id === u.id)).map(u => (
                <label key={u.id} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${selectedTo.includes(u.email) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  <input type="checkbox" className="hidden" checked={selectedTo.includes(u.email)} onChange={() => toggleRecipient(u.email)} />
                  {u.full_name || u.email}
                </label>
              ))}
              {(reunion?.participants || []).filter(p => p.email && !users.some(u => u.email === p.email)).map((p, i) => (
                <label key={i} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${selectedTo.includes(p.email) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  <input type="checkbox" className="hidden" checked={selectedTo.includes(p.email)} onChange={() => toggleRecipient(p.email)} />
                  {p.nom || p.email}
                </label>
              ))}
            </div>
          </div>

          {/* Destinataire supplémentaire */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Ajouter un destinataire</label>
            <select value={extraTo} onChange={e => setExtraTo(e.target.value)} className={inputCls}>
              <option value="">Sélectionner…</option>
              {users.filter(u => !selectedTo.includes(u.email)).map(u => (
                <option key={u.id} value={u.email}>{u.full_name || u.email}</option>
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
            {/* PDF auto */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20 mb-2">
              <FileText className="w-4 h-4 text-primary flex-shrink-0" />
              <span className="text-sm text-foreground flex-1 truncate">Reunion-{reunion?.numero || 'export'}.pdf</span>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">Auto</span>
            </div>
            {/* PJ du formulaire */}
            {(reunion?.pieces_jointes || []).map((pj, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 border border-blue-100 mb-1">
                <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
                <span className="text-sm flex-1 truncate">{pj.nom}</span>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">Réunion</span>
              </div>
            ))}
            {/* PJ supplémentaires */}
            {extraAttachments.map((pj, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 mb-1">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm flex-1 truncate">{pj.nom}</span>
                {pj.taille && <span className="text-xs text-muted-foreground">{(pj.taille / 1024).toFixed(1)} KB</span>}
                <button type="button" onClick={() => setExtraAttachments(prev => prev.filter((_, idx) => idx !== i))} className="p-1 rounded hover:bg-destructive/10 text-destructive"><X className="w-3.5 h-3.5" /></button>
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
            {sending ? 'Envoi…' : `Envoyer${allRecipients.length > 0 ? ` (${allRecipients.length})` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}