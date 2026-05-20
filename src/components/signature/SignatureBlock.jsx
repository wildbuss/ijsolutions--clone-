import { useState, useRef } from 'react';
import { Lock, Unlock, PenLine, Check, Trash2, Plus, User, Briefcase, Calendar, MapPin, Mail, Building2, Upload, X } from 'lucide-react';
import SignatureCanvas from './SignatureCanvas';
import { base44 } from '@/api/base44Client';

/**
 * SignatureBlock — Module signature électronique complet
 * Props:
 *   signatures: array of { id, personne, role, entreprise, email, adresse, date, signed_at, signature_hash, image, ip, user_agent }
 *   onChange: fn(newSignatures)
 *   isLocked: bool
 *   formData: object — pour hash d'intégrité
 *   currentUser: object (optionnel, auto-rempli)
 */

async function computeFormHash(formData) {
  try {
    const content = JSON.stringify(formData, Object.keys(formData || {}).sort());
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return 'hash-error';
  }
}

export { computeFormHash };

const inputCls = "w-full px-2.5 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";

function SignatureRow({ sig, i, isLocked, canvasFor, setCanvasFor, onUpdate, onRemove, onSign, onClear, currentUser }) {
  const isSigned = !!sig.signed_at;
  const fileRef = useRef(null);
  const [unlockConfirm, setUnlockConfirm] = useState(false);

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      await onSign(i, ev.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleLock = () => {
    onUpdate(i, 'signature_locked', true);
    onUpdate(i, 'signature_locked_at', new Date().toISOString());
    onUpdate(i, 'signature_locked_by', sig.personne || currentUser?.full_name || '');
  };

  const handleUnlock = () => {
    if (!unlockConfirm) { setUnlockConfirm(true); return; }
    onUpdate(i, 'signature_locked', false);
    onUpdate(i, 'signature_locked_at', '');
    onUpdate(i, 'signature_locked_by', '');
    setUnlockConfirm(false);
  };

  const isRowLocked = sig.signature_locked === true;
  const readOnly = isLocked || isRowLocked;

  return (
    <div className={`rounded-xl border p-4 transition-colors ${
      isRowLocked ? 'bg-blue-50 border-blue-200' :
      isSigned ? 'bg-green-50 border-green-200' :
      'bg-card border-border'
    }`}>

      {/* Badge verrouillé */}
      {isRowLocked && (
        <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-blue-100 rounded-lg text-blue-700 text-xs font-semibold">
          <Lock className="w-3.5 h-3.5" />
          Verrouillé le {sig.signature_locked_at ? new Date(sig.signature_locked_at).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' }) : ''} par {sig.signature_locked_by || '—'}
        </div>
      )}

      {/* Champs identité */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
        {/* Nom */}
        <div className="flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          {readOnly || isSigned ? (
            <span className="text-sm text-foreground font-medium">{sig.personne || '—'}</span>
          ) : (
            <input value={sig.personne || ''} onChange={e => onUpdate(i, 'personne', e.target.value)} placeholder="Nom complet *" className={inputCls} />
          )}
        </div>

        {/* Titre / Fonction */}
        <div className="flex items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          {readOnly || isSigned ? (
            <span className="text-sm text-muted-foreground">{sig.role || '—'}</span>
          ) : (
            <input value={sig.role || ''} onChange={e => onUpdate(i, 'role', e.target.value)} placeholder="Titre / Fonction" className={inputCls} />
          )}
        </div>

        {/* Entreprise */}
        <div className="flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          {readOnly || isSigned ? (
            <span className="text-sm text-muted-foreground">{sig.entreprise || '—'}</span>
          ) : (
            <input value={sig.entreprise || ''} onChange={e => onUpdate(i, 'entreprise', e.target.value)} placeholder="Entreprise" className={inputCls} />
          )}
        </div>

        {/* Courriel */}
        <div className="flex items-center gap-1.5">
          <Mail className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          {readOnly || isSigned ? (
            <span className="text-sm text-muted-foreground">{sig.email || '—'}</span>
          ) : (
            <input type="email" value={sig.email || ''} onChange={e => onUpdate(i, 'email', e.target.value)} placeholder="Courriel" className={inputCls} />
          )}
        </div>

        {/* Adresse */}
        <div className="flex items-start gap-1.5 sm:col-span-2">
          <MapPin className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0 mt-1.5" />
          {readOnly || isSigned ? (
            <span className="text-sm text-muted-foreground">{sig.adresse || '—'}</span>
          ) : (
            <textarea value={sig.adresse || ''} onChange={e => onUpdate(i, 'adresse', e.target.value)}
              placeholder="Adresse (optionnel)"
              rows={2}
              className={`${inputCls} resize-none`} />
          )}
        </div>

        {/* Date */}
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          {readOnly || isSigned ? (
            <span className="text-sm text-muted-foreground">{sig.date || '—'}</span>
          ) : (
            <input type="date" value={sig.date || ''} onChange={e => onUpdate(i, 'date', e.target.value)} className={inputCls} />
          )}
        </div>
      </div>

      {/* Zone signature */}
      {isSigned ? (
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            {sig.image && (
              <img src={sig.image} alt="Signature" className="h-12 bg-white rounded border border-green-200 px-2" />
            )}
            <div>
              <span className="flex items-center gap-1 text-xs text-green-700 font-semibold">
                <Check className="w-3 h-3" /> Signé le {sig.signed_at ? new Date(sig.signed_at).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }) : ''}
              </span>
              {sig.ip && <span className="text-xs text-muted-foreground block">IP : {sig.ip}</span>}
              {sig.signature_hash && <span className="text-xs text-muted-foreground font-mono">Réf : {sig.signature_hash.slice(0, 12)}</span>}
            </div>
            {!readOnly && (
              <button type="button" onClick={() => onClear(i)} className="ml-auto p-1.5 rounded hover:bg-red-100 text-red-400 transition-colors" title="Modifier la signature">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Bloc légal */}
          <div className="text-xs text-muted-foreground bg-muted/30 rounded-lg px-3 py-2 border border-border">
            Signature électronique conforme. Signé le {sig.signed_at ? new Date(sig.signed_at).toLocaleString('fr-CA') : '—'} par {sig.personne}{sig.email ? ` (${sig.email})` : ''}.{sig.ip ? ` IP : ${sig.ip}` : ''}
          </div>

          {/* Bouton verrou */}
          {!isLocked && (
            <div className="flex gap-2">
              {!isRowLocked ? (
                <button type="button" onClick={handleLock}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-medium transition-colors">
                  <Lock className="w-3 h-3" /> Verrouiller la signature
                </button>
              ) : (
                <button type="button" onClick={handleUnlock}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg font-medium transition-colors ${unlockConfirm ? 'bg-red-600 text-white' : 'bg-muted text-muted-foreground hover:bg-red-100 hover:text-red-700'}`}>
                  <Unlock className="w-3 h-3" /> {unlockConfirm ? 'Confirmer le déverrouillage' : 'Déverrouiller'}
                </button>
              )}
              {unlockConfirm && (
                <button type="button" onClick={() => setUnlockConfirm(false)} className="text-xs px-2 py-1 border border-border rounded-lg hover:bg-muted">Annuler</button>
              )}
            </div>
          )}
        </div>
      ) : !readOnly ? (
        <div className="space-y-2">
          {canvasFor === i ? (
            <div className="p-3 bg-muted/30 rounded-lg border border-border text-xs text-muted-foreground italic text-center">
              ✏️ Fenêtre de signature ouverte…
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button type="button"
                onClick={() => setCanvasFor(i)}
                disabled={!sig.personne?.trim()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed font-medium">
                <PenLine className="w-3.5 h-3.5" /> Dessiner la signature
              </button>
              <button type="button" onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-border hover:bg-muted transition-colors">
                <Upload className="w-3.5 h-3.5" /> Importer (PNG/JPG)
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/jpg,image/svg+xml" className="hidden" onChange={handleImport} />
              {!sig.personne?.trim() && (
                <span className="self-center text-xs text-muted-foreground">Renseignez le nom pour signer</span>
              )}
              <button type="button" onClick={() => onRemove(i)} className="ml-auto p-1.5 rounded hover:bg-red-100 text-red-400 transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function SignatureBlock({ signatures = [], onChange, isLocked = false, formData = {}, currentUser }) {
  const [canvasFor, setCanvasFor] = useState(null);

  // Persistance localStorage des métadonnées de signature (entreprise, email, adresse)
  const SIG_LS_KEY = 'sig_identity';
  const loadSigIdentity = () => { try { return JSON.parse(localStorage.getItem(SIG_LS_KEY) || '{}'); } catch { return {}; } };
  const saveSigIdentity = (data) => { try { localStorage.setItem(SIG_LS_KEY, JSON.stringify(data)); } catch {} };

  const addRow = () => {
    const saved = loadSigIdentity();
    onChange([...signatures, {
      id: crypto.randomUUID(),
      personne: currentUser?.full_name || '',
      role: saved.role || currentUser?.role || '',
      entreprise: saved.entreprise || '',
      email: saved.email || currentUser?.email || '',
      adresse: saved.adresse || '',
      date: new Date().toISOString().slice(0, 10),
      signed_at: null,
      signature_hash: null,
      image: null,
      ip: null,
      user_agent: null,
      signature_locked: false,
      signature_locked_at: '',
      signature_locked_by: '',
    }]);
  };

  const updateRow = (i, key, val) => {
    const arr = [...signatures];
    arr[i] = { ...arr[i], [key]: val };
    onChange(arr);
    // Persister entreprise, email, adresse, role dans localStorage pour pré-remplissage futur
    if (['entreprise', 'email', 'adresse', 'role'].includes(key)) {
      const saved = loadSigIdentity();
      saveSigIdentity({ ...saved, [key]: val });
    }
  };

  const removeRow = (i) => {
    onChange(signatures.filter((_, idx) => idx !== i));
  };

  const handleSign = async (i, dataURL) => {
    const hash = await computeFormHash(formData);
    const now = new Date().toISOString();
    // Récupérer IP publique (best-effort)
    let ip = '';
    try {
      const res = await fetch('https://api.ipify.org?format=json');
      const json = await res.json();
      ip = json.ip || '';
    } catch { ip = ''; }

    const arr = [...signatures];
    arr[i] = {
      ...arr[i],
      signed_at: now,
      signature_hash: hash,
      image: dataURL,
      ip,
      user_agent: navigator.userAgent,
    };
    onChange(arr);
    setCanvasFor(null);
  };

  const clearSignature = (i) => {
    const arr = [...signatures];
    arr[i] = { ...arr[i], signed_at: null, signature_hash: null, image: null, ip: null };
    onChange(arr);
  };

  const signedCount = signatures.filter(s => s.signed_at).length;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {signedCount}/{signatures.length} signature{signatures.length !== 1 ? 's' : ''} collectée{signedCount !== 1 ? 's' : ''}
        </p>
        {!isLocked && signatures.length === 0 && (
          <p className="text-xs text-amber-600 font-medium">Au moins 1 signature requise pour enregistrer</p>
        )}
        {signedCount > 0 && !isLocked && (
          <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
            <Check className="w-3 h-3" /> Prêt à enregistrer
          </span>
        )}
      </div>

      <div className="space-y-3">
        {signatures.map((sig, i) => (
          <SignatureRow
            key={sig.id || i}
            sig={sig}
            i={i}
            isLocked={isLocked}
            canvasFor={canvasFor}
            setCanvasFor={setCanvasFor}
            onUpdate={updateRow}
            onRemove={removeRow}
            onSign={handleSign}
            onClear={clearSignature}
            currentUser={currentUser}
          />
        ))}
      </div>

      {!isLocked && (
        <button type="button" onClick={addRow}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 transition-colors font-medium">
          <Plus className="w-3.5 h-3.5" /> Ajouter un signataire
        </button>
      )}

      {/* Canvas overlay fixed — indépendant du scroll container */}
      {canvasFor !== null && signatures[canvasFor] && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4">
          <div className="bg-card rounded-xl shadow-2xl w-full max-w-lg p-0 overflow-hidden">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-card">
              <p className="font-semibold text-sm text-foreground flex items-center gap-2">
                <PenLine className="w-4 h-4 text-primary" />
                Signature — {signatures[canvasFor]?.personne || 'Signataire'}
              </p>
              <button type="button" onClick={() => setCanvasFor(null)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors text-lg leading-none">✕</button>
            </div>
            <div className="p-5">
              <SignatureCanvas
                signataire={signatures[canvasFor]?.personne || 'Signataire'}
                onSave={(dataURL) => handleSign(canvasFor, dataURL)}
                onCancel={() => setCanvasFor(null)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}