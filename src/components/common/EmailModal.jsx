import { useState } from 'react';
import { X, Mail, Send, Bold, Italic, Underline, Strikethrough, Type, Paperclip } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

export default function EmailModal({ onClose, defaultSubject = '', defaultBody = '', defaultTo = '', pdfFn = null, pdfFilename = 'document.pdf' }) {
  const [to, setTo] = useState(defaultTo);
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [sending, setSending] = useState(false);
  const [attachPdf, setAttachPdf] = useState(!!pdfFn);

  const applyFormat = (tag) => {
    const ta = document.getElementById('email-body');
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const sel = body.substring(start, end);
    if (!sel) return;
    const tags = { bold: ['**', '**'], italic: ['_', '_'], underline: ['<u>', '</u>'], strike: ['~~', '~~'], mono: ['`', '`'] };
    const [open, close] = tags[tag] || ['', ''];
    const newBody = body.substring(0, start) + open + sel + close + body.substring(end);
    setBody(newBody);
  };

  const handleSend = async () => {
    if (!to.trim()) { notify('Destinataire requis.', 'warning'); return; }
    setSending(true);
    try {
      // Essai via intégration Base44 SendEmail
      await base44.integrations.Core.SendEmail({
        to: to.trim(),
        subject,
        body: body.replace(/\n/g, '<br/>'),
      });
      notify('Courriel envoyé !', 'success');
      onClose();
    } catch {
      // Fallback mailto
      const ccPart = cc ? `&cc=${encodeURIComponent(cc)}` : '';
      window.open(`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}${ccPart}&body=${encodeURIComponent(body)}`);
      notify('Ouverture du client courriel…', 'info');
      onClose();
    }
    setSending(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            <h2 className="font-semibold text-foreground">Envoyer par courriel</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* To */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">À *</label>
            <input value={to} onChange={e => setTo(e.target.value)} placeholder="destinataire@exemple.com" className={inputCls} />
          </div>
          {/* CC */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">CC</label>
            <input value={cc} onChange={e => setCc(e.target.value)} placeholder="cc@exemple.com" className={inputCls} />
          </div>
          {/* Subject */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Objet</label>
            <input value={subject} onChange={e => setSubject(e.target.value)} className={inputCls} />
          </div>

          {/* Toolbar */}
          <div className="flex items-center gap-1 px-2 py-1.5 border border-border rounded-lg bg-muted/30">
            {[
              { key: 'bold', icon: Bold, title: 'Gras' },
              { key: 'italic', icon: Italic, title: 'Italique' },
              { key: 'underline', icon: Underline, title: 'Souligné' },
              { key: 'strike', icon: Strikethrough, title: 'Barré' },
              { key: 'mono', icon: Type, title: 'Code' },
            ].map(({ key, icon: Icon, title }) => (
              <button key={key} type="button" title={title} onClick={() => applyFormat(key)}
                className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          {/* Body */}
          <textarea
            id="email-body"
            value={body}
            onChange={e => setBody(e.target.value)}
            rows={7}
            placeholder="Rédigez votre message…"
            className={inputCls + ' resize-none'}
          />

          {/* Attachments */}
          {pdfFn && (
            <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
              <input type="checkbox" checked={attachPdf} onChange={e => setAttachPdf(e.target.checked)} className="rounded" />
              <Paperclip className="w-4 h-4 text-muted-foreground" />
              Joindre le PDF généré (<span className="text-muted-foreground text-xs">{pdfFilename}</span>)
            </label>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 px-5 py-4 border-t border-border justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
          <button onClick={handleSend} disabled={sending}
            className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium disabled:opacity-60">
            <Send className="w-4 h-4" />
            {sending ? 'Envoi…' : 'Envoyer'}
          </button>
        </div>
      </div>
    </div>
  );
}