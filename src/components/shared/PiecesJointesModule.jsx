import { useRef, useState } from 'react';
import { Upload, FileText, File, Trash2, Download, Eye, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';

const isImage = (nom, url, type_fichier) =>
  (type_fichier && type_fichier.startsWith('image/')) ||
  /\.(jpg|jpeg|png|gif|webp|bmp|heic|heif|svg)$/i.test(nom || '') ||
  /\.(jpg|jpeg|png|gif|webp|bmp|heic|heif|svg)($|\?)/i.test(url || '');
const isPDF   = (nom, url) => /\.pdf$/i.test(nom || url || '');
const truncate = (str, n = 28) => str && str.length > n ? str.slice(0, n) + '…' : str;

function FileCardIcon({ nom, url }) {
  if (isPDF(nom, url))
    return <div className="w-full h-40 flex items-center justify-center bg-red-50 rounded-lg border border-red-100">
      <FileText className="w-10 h-10 text-red-400" />
    </div>;
  return <div className="w-full h-40 flex items-center justify-center bg-muted/40 rounded-lg border border-border">
    <File className="w-10 h-10 text-muted-foreground" />
  </div>;
}

/**
 * PiecesJointesModule — grille universelle
 * Props:
 *   value: [{ nom, url, taille, commentaire }]
 *   onChange: fn(newArray)
 *   label: string
 *   readOnly: bool
 *   maxFiles: number (default 50)
 */
export default function PiecesJointesModule({
  value = [],
  onChange,
  label = 'Pièces jointes',
  readOnly = false,
  maxFiles = 50,
}) {
  const [uploading, setUploading] = useState(false);
  const [dragOver,  setDragOver]  = useState(false);
  const fileRef = useRef(null);

  const uploadFiles = async (files) => {
    if (!files.length) return;
    if (value.length + files.length > maxFiles) {
      notify(`Maximum ${maxFiles} fichiers autorisés`, 'error'); return;
    }
    setUploading(true);
    const newItems = [...value];
    for (const file of files) {
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        newItems.push({ nom: file.name, url: file_url, taille: file.size, commentaire: '' });
        notify(`"${file.name}" ajouté`, 'success');
      } catch {
        notify(`Erreur upload : ${file.name}`, 'error');
      }
    }
    onChange(newItems);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleInput = (e) => uploadFiles(Array.from(e.target.files));
  const handleDrop  = (e) => { e.preventDefault(); setDragOver(false); uploadFiles(Array.from(e.dataTransfer.files)); };
  const remove      = (idx) => onChange(value.filter((_, i) => i !== idx));
  const setComment  = (idx, txt) => {
    const next = [...value];
    next[idx] = { ...next[idx], commentaire: txt.slice(0, 120) };
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {/* Label */}
      {label && <p className="text-sm font-medium text-foreground">{label}</p>}

      {/* Drop zone — masquée si readOnly */}
      {!readOnly && (
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => !uploading && fileRef.current?.click()}
          className={`flex flex-col items-center justify-center gap-2 px-4 py-4 rounded-xl border-2 border-dashed cursor-pointer transition-all
            ${dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary hover:bg-muted/30'}
            ${uploading ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          <Upload className={`w-5 h-5 ${dragOver ? 'text-primary' : 'text-muted-foreground'}`} />
          <p className="text-sm font-medium text-foreground text-center">
            {uploading ? 'Téléversement…' : 'Glisser-déposer ou cliquer pour ajouter'}
          </p>
          <p className="text-xs text-muted-foreground">JPG, PNG, HEIC, PDF, Word, Excel</p>
          <input
            ref={fileRef} type="file" multiple className="hidden"
            accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
            onChange={handleInput} disabled={uploading}
          />
        </div>
      )}

      {/* Grille — 4 col desktop, 3 tablette, 2 mobile */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {value.map((pj, i) => (
            <div key={i} className="group relative flex flex-col rounded-xl border border-border bg-card overflow-hidden shadow-sm hover:shadow-md transition-shadow">

              {/* Image ou icône générique */}
              {isImage(pj.nom, pj.url, pj.type_fichier) && pj.url ? (
                <div className="relative w-full h-40 overflow-hidden bg-muted/20">
                  <img
                    src={pj.url}
                    alt={pj.nom}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {/* Overlay actions au hover */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <a href={pj.url} target="_blank" rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="p-1.5 rounded-lg bg-white/90 text-gray-700 hover:bg-white transition-colors"
                      title="Voir en plein écran">
                      <Eye className="w-4 h-4" />
                    </a>
                    <a href={pj.url} download={pj.nom}
                      onClick={e => e.stopPropagation()}
                      className="p-1.5 rounded-lg bg-white/90 text-gray-700 hover:bg-white transition-colors"
                      title="Télécharger">
                      <Download className="w-4 h-4" />
                    </a>
                    {!readOnly && (
                      <button type="button" onClick={e => { e.stopPropagation(); remove(i); }}
                        className="p-1.5 rounded-lg bg-red-500/90 text-white hover:bg-red-600 transition-colors"
                        title="Supprimer">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative">
                  <FileCardIcon nom={pj.nom} url={pj.url} />
                  <div className="absolute top-2 right-2 flex gap-1">
                    {pj.url && (
                      <a href={pj.url} target="_blank" rel="noopener noreferrer"
                        className="p-1 rounded bg-white/90 text-gray-600 hover:text-primary shadow-sm"
                        title="Ouvrir">
                        <Eye className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {pj.url && (
                      <a href={pj.url} download={pj.nom}
                        className="p-1 rounded bg-white/90 text-gray-600 hover:text-primary shadow-sm"
                        title="Télécharger">
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {!readOnly && (
                      <button type="button" onClick={() => remove(i)}
                        className="p-1 rounded bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600 shadow-sm"
                        title="Supprimer">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Infos bas de card — padding moyen */}
              <div className="flex flex-col gap-1.5 p-3">
                {/* Nom du fichier */}
                <p className="text-xs font-medium text-foreground leading-tight truncate" title={pj.nom}>
                  {pj.nom || 'Fichier sans nom'}
                </p>

                {/* Commentaire court */}
                {!readOnly ? (
                  <input
                    type="text"
                    value={pj.commentaire || ''}
                    onChange={e => setComment(i, e.target.value)}
                    placeholder="Courte description…"
                    maxLength={120}
                    className="w-full text-xs px-2 py-1 rounded-md border border-border bg-muted/30 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 transition-colors"
                  />
                ) : pj.commentaire ? (
                  <p className="text-xs text-muted-foreground italic leading-snug">{pj.commentaire}</p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Compteur */}
      {value.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">{value.length} fichier{value.length > 1 ? 's' : ''}</p>
      )}
    </div>
  );
}