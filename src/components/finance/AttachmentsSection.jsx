/**
 * AttachmentsSection — Upload + liste des pièces jointes d'un rapport journalier
 * Utilise base44.integrations.Core.UploadFile pour l'upload
 */
import { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { DailyReportAttachmentService } from '../../lib/financeService';
import { notify } from '../../lib/useNotifications';
import { Upload, X, ExternalLink, Paperclip, Image, Trash2, Plus } from 'lucide-react';

const TYPE_OPTIONS = [
  { value: 'photo',    label: 'Photo' },
  { value: 'document', label: 'Document' },
  { value: 'plan',     label: 'Plan' },
  { value: 'autre',    label: 'Autre' },
];

function UploadModal({ reportId, onClose, onSaved }) {
  const fileRef = useRef(null);
  const [file, setFile]               = useState(null);
  const [nom, setNom]                 = useState('');
  const [description, setDescription] = useState('');
  const [type, setType]               = useState('photo');
  const [uploading, setUploading]     = useState(false);
  const [preview, setPreview]         = useState(null);

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    if (!nom) setNom(f.name);
    // Preview image si applicable
    if (f.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => setPreview(ev.target.result);
      reader.readAsDataURL(f);
    } else {
      setPreview(null);
    }
  };

  const handleUpload = async () => {
    if (!file) { notify('Veuillez sélectionner un fichier', 'error'); return; }
    setUploading(true);
    try {
      // Upload via intégration Base44
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      // Créer l'enregistrement en DB
      await DailyReportAttachmentService.create({
        report_id:   reportId,
        nom:         nom || file.name,
        url:         file_url,
        description: description || '',
        type_doc:    type,
        taille:      file.size,
        mime_type:   file.type,
      });

      notify('Fichier ajouté avec succès', 'success');
      onSaved();
      onClose();
    } catch (err) {
      console.error('[AttachmentsSection upload]', err);
      notify('Erreur lors de l\'upload : ' + (err?.message || 'Erreur inconnue'), 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Ajouter une pièce jointe</h2>
          <button type="button" onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Zone drop fichier */}
        <div
          onClick={() => fileRef.current?.click()}
          className="border-2 border-dashed border-border hover:border-primary/50 rounded-xl p-6 text-center cursor-pointer transition-colors group"
        >
          <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange} />
          {preview ? (
            <img src={preview} alt="aperçu" className="max-h-32 mx-auto rounded-lg object-contain mb-2" />
          ) : (
            <Upload className="w-8 h-8 text-muted-foreground/50 group-hover:text-primary/50 mx-auto mb-2 transition-colors" />
          )}
          {file ? (
            <p className="text-sm font-medium text-foreground">{file.name}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Cliquer pour choisir un fichier</p>
          )}
          {file && (
            <p className="text-xs text-muted-foreground mt-0.5">{(file.size / 1024).toFixed(0)} KB</p>
          )}
        </div>

        {/* Nom */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Nom du document</label>
          <input
            type="text"
            value={nom}
            onChange={e => setNom(e.target.value)}
            placeholder="ex: Photo fondations jour 3"
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        {/* Type */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Type</label>
          <select
            value={type}
            onChange={e => setType(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Description (optionnel)</label>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Contexte, remarques, zone concernée..."
            rows={3}
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          />
        </div>

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
            Annuler
          </button>
          <button type="button" onClick={handleUpload} disabled={uploading || !file}
            className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
            {uploading ? (
              <>
                <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" strokeOpacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10"/>
                </svg>
                Upload…
              </>
            ) : (
              <><Upload className="w-3.5 h-3.5" /> Ajouter</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AttachmentsSection({ reportId, attachments, onRefresh }) {
  const [showModal, setShowModal]     = useState(false);
  const [confirmDel, setConfirmDel]   = useState(null);
  const [deleting, setDeleting]       = useState(false);

  const handleDelete = async (att) => {
    setDeleting(true);
    await DailyReportAttachmentService.delete(att.id);
    notify('Pièce jointe supprimée', 'success');
    setConfirmDel(null);
    setDeleting(false);
    onRefresh();
  };

  const isImage = (url = '', mime = '') =>
    mime.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)$/i.test(url);

  const TYPE_COLORS = {
    photo:    'bg-pink-100 text-pink-700',
    document: 'bg-blue-100 text-blue-700',
    plan:     'bg-amber-100 text-amber-700',
    autre:    'bg-gray-100 text-gray-600',
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Pièces jointes ({attachments.length})</h3>
        <button type="button"
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-3.5 h-3.5" /> Ajouter
        </button>
      </div>

      {/* Liste */}
      {attachments.length === 0 ? (
        <div className="text-center py-12 space-y-2">
          <Paperclip className="w-10 h-10 text-muted-foreground/30 mx-auto" />
          <p className="text-sm text-muted-foreground">Aucune pièce jointe — ajoutez des photos ou documents</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {attachments.map((att, idx) => (
            <div key={att.id || idx} className="bg-card rounded-xl border border-border p-4 flex flex-col gap-2 group">
              {/* Prévisualisation image */}
              {isImage(att.url, att.mime_type || '') && att.url && (
                <img src={att.url} alt={att.nom || 'image'}
                  className="w-full h-32 object-cover rounded-lg border border-border" />
              )}

              {/* Nom + type */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate" title={att.nom}>
                    {att.nom || 'Fichier sans nom'}
                  </p>
                  {att.type_doc && (
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full mt-0.5 inline-block ${TYPE_COLORS[att.type_doc] || TYPE_COLORS.autre}`}>
                      {TYPE_OPTIONS.find(t => t.value === att.type_doc)?.label || att.type_doc}
                    </span>
                  )}
                </div>
                <button type="button" onClick={() => setConfirmDel(att)}
                  className="p-1 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Description */}
              {att.description && (
                <p className="text-xs text-muted-foreground italic leading-relaxed">{att.description}</p>
              )}

              {/* Lien ouvrir */}
              {att.url && (
                <a href={att.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-primary hover:underline mt-auto">
                  <ExternalLink className="w-3 h-3" />
                  Ouvrir le fichier
                </a>
              )}

              {/* Taille */}
              {att.taille && (
                <p className="text-[10px] text-muted-foreground/70">{(att.taille / 1024).toFixed(0)} KB</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal upload */}
      {showModal && (
        <UploadModal
          reportId={reportId}
          onClose={() => setShowModal(false)}
          onSaved={onRefresh}
        />
      )}

      {/* Confirm suppression */}
      {confirmDel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-card rounded-xl border border-border shadow-xl p-5 w-full max-w-sm space-y-4">
            <p className="text-sm font-medium text-foreground">
              Supprimer <span className="font-bold">«{confirmDel.nom || 'ce fichier'}»</span> ?
            </p>
            <p className="text-xs text-muted-foreground">Cette action est irréversible.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmDel(null)}
                className="flex-1 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">
                Annuler
              </button>
              <button type="button" onClick={() => handleDelete(confirmDel)} disabled={deleting}
                className="flex-1 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm hover:bg-destructive/90 disabled:opacity-50 transition-colors">
                {deleting ? 'Suppression…' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}