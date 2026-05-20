/**
 * LinkedDocumentPicker.jsx
 * Sélecteur de documents liés (BT / ODCP / Livrable) filtré par projet.
 * Utilisé dans BTForm, ODCPForm, LivrableForm.
 *
 * Règle : seuls les documents du MÊME projet (projetId) sont proposés.
 * Le lien est OPTIONNEL — l'utilisateur peut ne rien choisir.
 */
import { useState } from 'react';
import { Link2, X, ChevronDown, ChevronUp } from 'lucide-react';

const inp = 'w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition-colors';
const lbl = 'block text-xs font-medium text-muted-foreground mb-1';

/**
 * @param {string}   projetId              - ID du projet courant (filtre)
 * @param {string}   linkedBtId            - ID du BT lié (ou '')
 * @param {Function} setLinkedBtId
 * @param {string}   linkedOdcpId          - ID de l'ODCP lié (ou '')
 * @param {Function} setLinkedOdcpId
 * @param {string}   linkedLivrableId      - ID du livrable lié (ou '')
 * @param {Function} setLinkedLivrableId
 * @param {Array}    allBTs                - tous les BTs chargés (filtre côté composant)
 * @param {Array}    allODCPs              - tous les ODCPs chargés
 * @param {Array}    allLivrables          - tous les livrables chargés
 * @param {boolean}  hideBt                - masquer section BT (ex: dans BTForm)
 * @param {boolean}  hideOdcp              - masquer section ODCP
 * @param {boolean}  hideLivrable          - masquer section Livrable
 * @param {boolean}  defaultOpen           - ouvert par défaut
 */
export default function LinkedDocumentPicker({
  projetId,
  linkedBtId = '',      setLinkedBtId = () => {},
  linkedOdcpId = '',    setLinkedOdcpId = () => {},
  linkedLivrableId = '', setLinkedLivrableId = () => {},
  allBTs = [],
  allODCPs = [],
  allLivrables = [],
  hideBt = false,
  hideOdcp = false,
  hideLivrable = false,
  defaultOpen = false,
}) {
  const [open, setOpen] = useState(defaultOpen);

  // Filtrer par projet — RÈGLE PRINCIPALE
  const btsDuProjet       = projetId ? allBTs.filter(b => b.projet_id === projetId)       : allBTs;
  const odcpsDuProjet     = projetId ? allODCPs.filter(o => o.projet_id === projetId)     : allODCPs;
  const livrablesDuProjet = projetId ? allLivrables.filter(l => l.projet_id === projetId) : allLivrables;

  const hasLinks = linkedBtId || linkedOdcpId || linkedLivrableId;
  const totalDocs = btsDuProjet.length + odcpsDuProjet.length + livrablesDuProjet.length;

  const labelFor = (items, id) => {
    const item = items.find(i => i.id === id);
    if (!item) return '';
    return (item.revision || item.numero || item.id?.slice(0, 8) || '') +
           (item.titre ? ' — ' + item.titre : '');
  };

  return (
    <div className="rounded-xl border border-dashed border-border bg-muted/10 overflow-hidden">
      {/* Header toggle */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <span className="text-sm font-medium text-foreground">
            Lier un document
          </span>
          {hasLinks && (
            <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">
              {[linkedBtId, linkedOdcpId, linkedLivrableId].filter(Boolean).length} lien(s)
            </span>
          )}
          {!projetId && (
            <span className="text-xs text-orange-500">
              (choisir un projet d&apos;abord)
            </span>
          )}
        </div>
        {open
          ? <ChevronUp className="w-4 h-4 text-muted-foreground" />
          : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 space-y-3">
          {!projetId ? (
            <p className="text-xs text-muted-foreground py-2">
              Sélectionnez d&apos;abord un projet pour voir les documents disponibles.
            </p>
          ) : totalDocs === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              Aucun document dans ce projet — créez d&apos;abord des BTs, ODCPs ou Livrables.
            </p>
          ) : (
            <>
              {/* BT */}
              {!hideBt && btsDuProjet.length > 0 && (
                <div>
                  <label className={lbl}>
                    Bon de Travail lié
                    <span className="ml-1 text-muted-foreground/60">({btsDuProjet.length} dans ce projet)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={linkedBtId}
                      onChange={e => setLinkedBtId(e.target.value)}
                      className={inp + ' flex-1'}
                    >
                      <option value="">— Aucun —</option>
                      {btsDuProjet.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.revision || b.numero || b.id.slice(0, 8)}
                          {b.titre ? ' — ' + b.titre : ''}
                        </option>
                      ))}
                    </select>
                    {linkedBtId && (
                      <button
                        type="button"
                        onClick={() => setLinkedBtId('')}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground flex-shrink-0"
                        title="Retirer le lien"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {linkedBtId && (
                    <p className="text-xs text-primary mt-1 flex items-center gap-1">
                      <Link2 className="w-3 h-3" />
                      {labelFor(btsDuProjet, linkedBtId)}
                    </p>
                  )}
                </div>
              )}

              {/* ODCP */}
              {!hideOdcp && odcpsDuProjet.length > 0 && (
                <div>
                  <label className={lbl}>
                    ODCP lié
                    <span className="ml-1 text-muted-foreground/60">({odcpsDuProjet.length} dans ce projet)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={linkedOdcpId}
                      onChange={e => setLinkedOdcpId(e.target.value)}
                      className={inp + ' flex-1'}
                    >
                      <option value="">— Aucun —</option>
                      {odcpsDuProjet.map(o => (
                        <option key={o.id} value={o.id}>
                          {o.revision || o.numero || o.id.slice(0, 8)}
                          {o.titre ? ' — ' + o.titre : ''}
                        </option>
                      ))}
                    </select>
                    {linkedOdcpId && (
                      <button
                        type="button"
                        onClick={() => setLinkedOdcpId('')}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground flex-shrink-0"
                        title="Retirer le lien"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {linkedOdcpId && (
                    <p className="text-xs text-primary mt-1 flex items-center gap-1">
                      <Link2 className="w-3 h-3" />
                      {labelFor(odcpsDuProjet, linkedOdcpId)}
                    </p>
                  )}
                </div>
              )}

              {/* Livrable */}
              {!hideLivrable && livrablesDuProjet.length > 0 && (
                <div>
                  <label className={lbl}>
                    Livrable lié
                    <span className="ml-1 text-muted-foreground/60">({livrablesDuProjet.length} dans ce projet)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={linkedLivrableId}
                      onChange={e => setLinkedLivrableId(e.target.value)}
                      className={inp + ' flex-1'}
                    >
                      <option value="">— Aucun —</option>
                      {livrablesDuProjet.map(l => (
                        <option key={l.id} value={l.id}>
                          {l.revision || l.numero || l.id.slice(0, 8)}
                          {l.titre ? ' — ' + l.titre : ''}
                        </option>
                      ))}
                    </select>
                    {linkedLivrableId && (
                      <button
                        type="button"
                        onClick={() => setLinkedLivrableId('')}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground flex-shrink-0"
                        title="Retirer le lien"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {linkedLivrableId && (
                    <p className="text-xs text-primary mt-1 flex items-center gap-1">
                      <Link2 className="w-3 h-3" />
                      {labelFor(livrablesDuProjet, linkedLivrableId)}
                    </p>
                  )}
                </div>
              )}

              {/* Résumé liens actifs */}
              {hasLinks && (
                <div className="pt-1 border-t border-border/40">
                  <button
                    type="button"
                    onClick={() => { setLinkedBtId(''); setLinkedOdcpId(''); setLinkedLivrableId(''); }}
                    className="text-xs text-destructive hover:text-destructive/80 flex items-center gap-1"
                  >
                    <X className="w-3 h-3" /> Effacer tous les liens
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
