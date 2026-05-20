/**
 * FinanceDossierDocuments — Gestion des pièces jointes d'un dossier Finance
 * Utilise base44.integrations.Core.UploadFile + FinanceAttachment entity
 */
import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';
import {
  Upload, Trash2, Download, FileText, Image, File, Loader2, Plus, X, Eye, ExternalLink,
} from 'lucide-react';

const TYPE_OPTIONS = [
  { value: 'photo',    label: 'Photo' },
  { value: 'facture',  label: 'Facture' },
  { value: 'contrat',  label: 'Contrat' },
  { value: 'plan',     label: 'Plan' },
  { value: 'autre',    label: 'Autre' },
];

const TYPE_COLORS = {
  photo:   'bg-pink-100 text-pink-700',
  facture: 'bg-blue-100 text-blue-700',
  contrat: 'bg-purple-100 text-purple-700',
  plan:    'bg-amber-100 text-amber-700',
  autre:   'bg-gray-100 text-gray-600',
};

function isImage(type = '', nom = '') {
  return type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)$/i.test(nom);
}

function FileIcon({ type, nom }) {
  if (isImage(type, nom)) return <Image className="w-4 h-4 text-blue-500" />;
  if (type.includes('pdf') || nom?.endsWith('.pdf')) return <FileText className="w-4 h-4 text-red-500" />;
  return <File className="w-4 h-4 text-gray-500" />;
}

function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

// ── Modal d'ajout avec nom + type + description ──────────────
function UploadModal({ dossierId, dossierInfo, onClose, onSaved }) {
  const fileRef = useRef(null);
  const [file, setFile]               = useState(null);
  const [preview, setPreview]         = useState(null);
  const [nom, setNom]                 = useState('');
  const [type, setType]               = useState('autre');
  const [notes, setNotes]             = useState('');
  const [uploading, setUploading]     = useState(false);

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    if (!nom) setNom(f.name);
    if (f.type.startsWith('image/')) {
      setType('photo');
      const reader = new FileReader();
      reader.onload = (ev) => setPreview(ev.target.result);
      reader.readAsDataURL(f);
    } else if (f.type.includes('pdf')) {
      setType('autre');
      setPreview(null);
    } else {
      setPreview(null);
    }
  };

  const handleUpload = async () => {
    if (!file) { notify('Veuillez sélectionner un fichier', 'error'); return; }
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.entities.FinanceAttachment.create({
        dossier_id:     dossierId,
        dossier_numero: dossierInfo.numero || '',
        dossier_titre:  dossierInfo.titre || dossierInfo.projet_nom || '',
        fichier_nom:    nom || file.name,
        fichier_url:    file_url,
        fichier_type:   file.type,
        fichier_taille: file.size,
        type_document:  type,
        notes:          notes,
      });
      notify(`"${nom || file.name}" ajouté`, 'success');
      onSaved();
      onClose();
    } catch (err) {
      console.error('[FinanceDossierDocuments upload]', err);
      notify('Erreur upload : ' + (err?.message || 'Erreur inconnue'), 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Ajouter un document</h2>
          <button type="button" onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Zone sélection fichier */}
        <div
          onClick={() => fileRef.current?.click()}
          className="border-2 border-dashed border-border hover:border-primary/50 rounded-xl p-6 text-center cursor-pointer transition-colors group"
        >
          <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange}
            accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.heic,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" />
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
          {file && <p className="text-xs text-muted-foreground mt-0.5">{formatSize(file.size)}</p>}
        </div>

        {/* Nom */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Nom du document</label>
          <input type="text" value={nom} onChange={e => setNom(e.target.value)}
            placeholder="ex: Facture béton - mai 2026"
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>

        {/* Type */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Catégorie</label>
          <select value={type} onChange={e => setType(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30">
            {TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* Notes / description */}
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">Description / Notes (optionnel)</label>
          <textarea value={notes} onChange={e => setNotes(e.target.value)}
            placeholder="Contexte, remarques, zone concernée, numéro de référence..."
            rows={3}
            className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
        </div>

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
            Annuler
          </button>
          <button type="button" onClick={handleUpload} disabled={uploading || !file}
            className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
            {uploading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Upload…</>
            ) : (
              <><Upload className="w-3.5 h-3.5" /> Ajouter</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Composant principal ───────────────────────────────────────
export default function FinanceDossierDocuments({ dossier }) {
  const [documents, setDocuments]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [showModal, setShowModal]   = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [filterType, setFilterType] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const all = await base44.entities.FinanceAttachment.list('-created_date', 500);
      setDocuments((all || []).filter(d => d.dossier_id === dossier.id));
    } catch (err) {
      console.error('[FinanceDossierDocuments load]', err);
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (dossier?.id) load(); }, [dossier?.id]);

  const handleDelete = async (doc) => {
    await base44.entities.FinanceAttachment.delete(doc.id);
    notify('Document supprimé', 'success');
    setConfirmDel(null);
    setDocuments(prev => prev.filter(d => d.id !== doc.id));
  };

  const filtered = filterType ? documents.filter(d => d.type_document === filterType) : documents;

  return (
    <div className="space-y-4">
      {/* Barre d'actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFilterType('')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${!filterType ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
          >
            Tous ({documents.length})
          </button>
          {TYPE_OPTIONS.map(o => {
            const count = documents.filter(d => d.type_document === o.value).length;
            if (count === 0) return null;
            return (
              <button key={o.value} type="button"
                onClick={() => setFilterType(o.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filterType === o.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
              >
                {o.label} ({count})
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Ajouter un document
        </button>
      </div>

      {/* Contenu */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 space-y-2">
          <File className="w-10 h-10 text-muted-foreground/30 mx-auto" />
          <p className="text-sm text-muted-foreground">
            {filterType ? 'Aucun document dans cette catégorie' : 'Aucun document — ajoutez-en un'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(doc => (
            <div key={doc.id}
              className="flex items-start gap-3 p-3 rounded-xl border border-border bg-card hover:bg-muted/30 transition-colors group">
              {/* Icône */}
              <div className="mt-0.5 flex-shrink-0">
                <FileIcon type={doc.fichier_type || ''} nom={doc.fichier_nom} />
              </div>

              {/* Infos */}
              <div className="flex-1 min-w-0 space-y-0.5">
                <p className="text-sm font-medium text-foreground truncate">{doc.fichier_nom}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  {doc.type_document && (
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${TYPE_COLORS[doc.type_document] || TYPE_COLORS.autre}`}>
                      {TYPE_OPTIONS.find(t => t.value === doc.type_document)?.label || doc.type_document}
                    </span>
                  )}
                  {doc.fichier_taille > 0 && (
                    <span className="text-xs text-muted-foreground">{formatSize(doc.fichier_taille)}</span>
                  )}
                  {doc.created_date && (
                    <span className="text-xs text-muted-foreground">
                      {new Date(doc.created_date).toLocaleDateString('fr-CA')}
                    </span>
                  )}
                </div>
                {doc.notes && (
                  <p className="text-xs text-muted-foreground italic leading-relaxed pt-0.5">{doc.notes}</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                {doc.fichier_url && (
                  <a href={doc.fichier_url} target="_blank" rel="noopener noreferrer"
                    className="p-1.5 rounded-lg hover:bg-blue-100 text-blue-600 transition-colors" title="Ouvrir">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {doc.fichier_url && (
                  <a href={doc.fichier_url} download={doc.fichier_nom}
                    className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors" title="Télécharger">
                    <Download className="w-3.5 h-3.5" />
                  </a>
                )}
                <button type="button" onClick={() => setConfirmDel(doc)}
                  className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Supprimer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal upload */}
      {showModal && (
        <UploadModal
          dossierId={dossier.id}
          dossierInfo={dossier}
          onClose={() => setShowModal(false)}
          onSaved={load}
        />
      )}

      {/* Confirm suppression */}
      {confirmDel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-card rounded-xl border border-border shadow-xl p-5 w-full max-w-sm space-y-4">
            <p className="text-sm font-medium text-foreground">
              Supprimer <span className="font-bold">«{confirmDel.fichier_nom}»</span> ?
            </p>
            <p className="text-xs text-muted-foreground">Cette action est irréversible.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmDel(null)}
                className="flex-1 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">
                Annuler
              </button>
              <button type="button" onClick={() => handleDelete(confirmDel)}
                className="flex-1 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm hover:bg-destructive/90 transition-colors">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}