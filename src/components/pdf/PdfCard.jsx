import { FileText } from 'lucide-react';
import { PdfActionBar } from './PdfActionBar';

const STATUS_COLORS = {
  brouillon:   'bg-gray-100 text-gray-600',
  en_cours:    'bg-blue-100 text-blue-700',
  en_revision: 'bg-amber-100 text-amber-700',
  ferme:       'bg-green-100 text-green-700',
  archive:     'bg-gray-100 text-gray-500',
  ouvert:      'bg-blue-100 text-blue-700',
  clos:        'bg-green-100 text-green-700',
  approuve:    'bg-green-100 text-green-700',
  ebauche:     'bg-gray-100 text-gray-500',
};

/**
 * PdfCard — carte PDF universelle
 * Règles de verrouillage respectées via PdfActionBar:
 *   Voir/Téléch/Email = jamais bloqués
 *   Signer = bloqué si signature_locked
 *   Éditer = bloqué si pdf_locked
 */
export function PdfCard({
  item,
  onView,
  onEdit,
  onSign,
  onLockSig,
  onLockPdf,
  onEmail,
  onDelete,
}) {
  const hasPdf = !!(item.pdf_url || item.pdfUrl || item.pdf);
  const isSigLocked = item?.signature_locked === true || item?.is_locked === true;
  const isPdfLocked = item?.pdf_locked === true;
  const statut = item.statut_formulaire || item.statut || 'brouillon';
  const statusCls = STATUS_COLORS[statut] || 'bg-gray-100 text-gray-500';
  const numero = item.numero || item.id?.slice(0, 8) || '—';
  const titre = item.titre || item.nom || item.description?.slice(0, 40) || '—';
  const date = item.date_reunion || item.date_incident || item.date_inspection || item.created_date?.slice(0, 10) || '';
  const sigLockedBy = item?.signature_locked_by_name || item?.locked_by || '';
  const pdfLockedBy = item?.pdf_locked_by_name || item?.pdf_locked_by || '';

  return (
    <div className="border border-border rounded-xl bg-card overflow-hidden hover:shadow-md transition-shadow flex flex-col">
      {/* Thumbnail */}
      <div
        className="h-16 bg-muted/40 flex items-center justify-center cursor-pointer hover:bg-muted/60 transition-colors border-b border-border"
        onClick={() => hasPdf && onView && onView(item)}
      >
        {hasPdf ? (
          <div className="flex flex-col items-center gap-1">
            <FileText className="w-6 h-6 text-primary" />
            <span className="text-[10px] text-primary font-medium">Ouvrir PDF</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <FileText className="w-6 h-6 text-muted-foreground" />
            <span className="text-[10px] text-muted-foreground">Aucun PDF</span>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-2.5 flex-1 space-y-1">
        <div className="font-semibold text-xs text-primary">{numero}</div>
        <div className="text-xs text-foreground line-clamp-2 leading-snug">{titre}</div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {date && <span className="text-[10px] text-muted-foreground">{date}</span>}
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${statusCls}`}>{statut}</span>
        </div>

        {/* Badges verrous — affichés SEULEMENT si verrouillé */}
        {(isSigLocked || isPdfLocked) && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {isSigLocked && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 font-medium"
                title={`Signature verrouillée${sigLockedBy ? ` par ${sigLockedBy}` : ''}`}>
                ✍ 🔒{sigLockedBy ? ` ${sigLockedBy.split(' ')[0]}` : ''}
              </span>
            )}
            {isPdfLocked && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium"
                title={`PDF v${item.pdf_version || 1} verrouillé${pdfLockedBy ? ` par ${pdfLockedBy}` : ''}`}>
                📄 🔒 v{item.pdf_version || 1}{pdfLockedBy ? ` ${pdfLockedBy.split(' ')[0]}` : ''}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Action bar */}
      <div className="px-2.5 pb-2.5">
        <PdfActionBar
          item={item}
          variant="card"
          compact={true}
          onView={hasPdf ? onView : undefined}
          onEdit={onEdit}
          onSign={onSign}
          onLockSig={onLockSig}
          onLockPdf={onLockPdf}
          onEmail={onEmail}
          onDelete={onDelete}
        />
      </div>
    </div>
  );
}