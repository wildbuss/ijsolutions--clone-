import { Eye, Download, Edit2, PenTool, Lock, FileText, Mail, Trash2, MoreVertical } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { downloadPdf, buildPdfFilename } from '../../utils/pdfUtils';

/**
 * PdfActionBar — barre d'actions PDF universelle
 *
 * Règles de verrouillage (table des règles):
 *  Icône      | Verr.Sig | Verr.PDF
 *  Voir       | libre ✅  | libre ✅
 *  Téléch.    | libre ✅  | libre ✅
 *  Email      | libre ✅  | libre ✅
 *  Signer     | bloqué 🔒 | libre ✅
 *  Éditer     | libre ✅  | bloqué 🔒
 *  V.Sig      | toggle   | libre ✅
 *  V.PDF      | libre ✅  | toggle
 *
 * variant="bar"  → ligne d'icônes horizontale
 * variant="menu" → dropdown ⋮ vertical
 * variant="card" → grille compacte
 */
export function PdfActionBar({
  item,
  variant = 'bar',
  onView,       // callback(item) → ouvre le visionneur intégré
  onEdit,       // bloqué si pdf_locked
  onSign,       // bloqué si signature_locked
  onLockSig,
  onLockPdf,
  onEmail,      // jamais bloqué
  onDelete,
  showLabels = false,
  compact = false,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isSigLocked = item?.signature_locked === true || item?.is_locked === true;
  const isPdfLocked = item?.pdf_locked === true;
  const hasPdf = !!(item?.pdf_url || item?.pdfUrl || item?.pdf);

  const sigLockedBy = item?.signature_locked_by_name || item?.locked_by || '';
  const sigLockedAt = item?.signature_locked_at || item?.locked_at || '';
  const pdfLockedBy = item?.pdf_locked_by_name || item?.pdf_locked_by || '';
  const pdfLockedAt = item?.pdf_locked_at || '';

  const fmt = (d) => d ? new Date(d).toLocaleDateString('fr-CA') : '';

  const actions = [
    // ── TOUJOURS DISPONIBLES (jamais bloqués) ──
    {
      id: 'view',
      Icon: Eye,
      label: 'Voir',
      tooltip: hasPdf ? 'Ouvrir dans le visionneur PDF' : 'Aucun PDF disponible',
      onClick: () => onView ? onView(item) : null,
      disabled: !hasPdf || !onView,
      color: 'text-primary',
    },
    {
      id: 'download',
      Icon: Download,
      label: 'Télécharger',
      tooltip: hasPdf ? 'Télécharger le PDF' : 'Aucun PDF disponible',
      onClick: async () => {
        const url = item?.pdf_url || item?.pdfUrl || item?.pdf;
        if (url) await downloadPdf(url, buildPdfFilename(item));
      },
      disabled: !hasPdf,
      color: 'text-blue-600',
    },
    ...(onEmail ? [{
      id: 'email',
      Icon: Mail,
      label: 'Envoyer',
      tooltip: 'Envoyer par courriel',
      onClick: () => onEmail(item),
      disabled: false, // jamais bloqué
      color: 'text-teal-600',
    }] : []),
    // ── BLOQUÉ PAR VERROU SIGNATURE ──
    ...(onSign ? [{
      id: 'sign',
      Icon: PenTool,
      label: isSigLocked ? 'Signé 🔒' : 'Signer',
      tooltip: isSigLocked
        ? `Signature verrouillée${sigLockedBy ? ` par ${sigLockedBy}` : ''}${sigLockedAt ? ` le ${fmt(sigLockedAt)}` : ''}`
        : 'Apposer une signature',
      onClick: () => !isSigLocked && onSign(item),
      disabled: isSigLocked,
      active: isSigLocked,
      color: isSigLocked ? 'text-green-600' : 'text-purple-600',
    }] : []),
    // ── BLOQUÉ PAR VERROU PDF ──
    ...(onEdit ? [{
      id: 'edit',
      Icon: Edit2,
      label: isPdfLocked ? 'Verrouillé 🔒' : 'Éditer',
      tooltip: isPdfLocked
        ? `Édition verrouillée${pdfLockedBy ? ` par ${pdfLockedBy}` : ''}${pdfLockedAt ? ` le ${fmt(pdfLockedAt)}` : ''}`
        : 'Modifier le formulaire',
      onClick: () => !isPdfLocked && onEdit(item),
      disabled: isPdfLocked,
      active: isPdfLocked,
      color: isPdfLocked ? 'text-amber-600' : 'text-muted-foreground',
    }] : []),
    // ── VERROUS (toggles indépendants) ──
    ...(onLockSig ? [{
      id: 'lock_sig',
      Icon: Lock,
      label: isSigLocked ? `Sig. verr.` : 'Verr. sig.',
      tooltip: isSigLocked
        ? `Signature verrouillée${sigLockedBy ? ` par ${sigLockedBy}` : ''}${sigLockedAt ? ` le ${fmt(sigLockedAt)}` : ''}`
        : 'Verrouiller la signature',
      onClick: () => onLockSig(item),
      active: isSigLocked,
      color: isSigLocked ? 'text-green-600' : 'text-muted-foreground',
    }] : []),
    ...(onLockPdf ? [{
      id: 'lock_pdf',
      Icon: FileText,
      label: isPdfLocked ? `PDF v${item?.pdf_version || 1} verr.` : 'Verr. PDF',
      tooltip: isPdfLocked
        ? `PDF v${item?.pdf_version || 1} verrouillé${pdfLockedBy ? ` par ${pdfLockedBy}` : ''}${pdfLockedAt ? ` le ${fmt(pdfLockedAt)}` : ''}`
        : 'Verrouiller cette version PDF',
      onClick: () => onLockPdf(item),
      active: isPdfLocked,
      color: isPdfLocked ? 'text-blue-600' : 'text-muted-foreground',
    }] : []),
    ...(onDelete ? [{
      id: 'delete',
      Icon: Trash2,
      label: 'Supprimer',
      tooltip: 'Supprimer',
      onClick: () => onDelete(item),
      danger: true,
      color: 'text-destructive',
    }] : []),
  ];

  const btnCls = (a) => [
    'inline-flex items-center justify-center gap-1 rounded-lg border transition-all duration-150',
    'p-1.5',
    a.disabled ? 'opacity-30 cursor-not-allowed border-border text-muted-foreground' :
    a.danger ? 'border-border hover:bg-red-50 hover:border-red-300 text-destructive/70 hover:text-destructive' :
    a.active ? `border-current ${a.color}` :
    `border-border hover:bg-muted/60 ${a.color}`,
    showLabels ? 'px-2 text-xs' : '',
  ].filter(Boolean).join(' ');

  if (variant === 'bar' || variant === 'compact') {
    return (
      <div className="flex items-center gap-1 flex-wrap">
        {actions.map(a => (
          <button key={a.id} title={a.tooltip} onClick={a.onClick} disabled={a.disabled}
            className={btnCls(a)}>
            <a.Icon className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            {showLabels && <span>{a.label}</span>}
          </button>
        ))}
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className="flex items-center gap-1 flex-wrap">
        {actions.map(a => (
          <button key={a.id} title={a.tooltip} onClick={a.onClick} disabled={a.disabled}
            className={btnCls(a)}>
            <a.Icon className="w-3.5 h-3.5" />
          </button>
        ))}
      </div>
    );
  }

  if (variant === 'menu') {
    return (
      <div ref={menuRef} className="relative">
        <button onClick={() => setMenuOpen(o => !o)}
          className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground">
          <MoreVertical className="w-4 h-4" />
        </button>
        {menuOpen && (
          <div className="absolute right-0 top-full mt-1 bg-card border border-border rounded-xl shadow-xl z-50 min-w-44 overflow-hidden">
            {actions.map(a => (
              <button key={a.id} onClick={() => { a.onClick(); setMenuOpen(false); }}
                disabled={a.disabled}
                className={[
                  'w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-muted transition-colors',
                  a.disabled ? 'opacity-30 cursor-not-allowed' : '',
                  a.danger ? 'text-destructive hover:bg-red-50' : a.active ? a.color : 'text-foreground',
                ].join(' ')}>
                <a.Icon className="w-3.5 h-3.5 flex-shrink-0" />
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return null;
}