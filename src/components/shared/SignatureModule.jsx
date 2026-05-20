import { useRef, useState, useEffect } from 'react';
import { Eraser, Check } from 'lucide-react';

/**
 * Module de signature — pad + champs adresse/email persistés (localStorage)
 * Props: value, onChange, signerName, signerEmail, signerAdresse, onMetaChange
 */
export default function SignatureModule({ value, onChange, signerName, signerEmail = '', signerAdresse = '', onMetaChange }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [confirmed, setConfirmed] = useState(!!value);
  const [confirmedAt, setConfirmedAt] = useState(null);

  const LS_KEY = 'sig_meta_' + (signerName || 'user');
  const loadMeta = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { return {}; } };
  const [meta, setMeta] = useState(() => {
    const saved = loadMeta();
    return { email: signerEmail || saved.email || '', adresse: signerAdresse || saved.adresse || '' };
  });

  const updateMeta = (field, val) => {
    const updated = { ...meta, [field]: val };
    setMeta(updated);
    try { localStorage.setItem(LS_KEY, JSON.stringify(updated)); } catch {}
    if (onMetaChange) onMetaChange(updated);
  };

  useEffect(() => {
    if (value && canvasRef.current) {
      const img = new Image();
      img.onload = () => { const ctx = canvasRef.current?.getContext('2d'); if (ctx) ctx.drawImage(img, 0, 0); };
      img.src = value;
    }
  }, []);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if (e.touches) return { x: (e.touches[0].clientX - rect.left) * scaleX, y: (e.touches[0].clientY - rect.top) * scaleY };
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = (e) => {
    if (confirmed) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e, canvas);
    ctx.beginPath(); ctx.moveTo(pos.x, pos.y);
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    setDrawing(true);
  };

  const draw = (e) => {
    if (!drawing || confirmed) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e, canvas);
    ctx.lineTo(pos.x, pos.y); ctx.stroke();
  };

  const stopDraw = () => setDrawing(false);

  const clear = () => {
    const canvas = canvasRef.current;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    setConfirmed(false); setConfirmedAt(null); onChange('');
  };

  const confirm = () => {
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const now = new Date();
    setConfirmed(true); setConfirmedAt(now); onChange(dataUrl);
  };

  return (
    <div className="border rounded-xl overflow-hidden border-border">
      <div className="px-4 py-3 bg-muted/30 border-b border-border flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">Signature *</span>
        {confirmed && confirmedAt && (
          <span className="text-xs text-muted-foreground">
            Signé par : {signerName || 'Utilisateur'} — {confirmedAt.toLocaleDateString('fr-CA')} {confirmedAt.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>

      {/* Adresse + courriel — persistés localStorage */}
      <div className="px-4 py-2 border-b border-border bg-muted/10 grid grid-cols-1 md:grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Adresse</label>
          <input type="text" value={meta.adresse} onChange={e => updateMeta('adresse', e.target.value)}
            placeholder="Adresse du signataire..."
            className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary" />
        </div>
        <div>
          <label className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Courriel</label>
          <input type="email" value={meta.email} onChange={e => updateMeta('email', e.target.value)}
            placeholder="courriel@exemple.com"
            className="w-full mt-0.5 px-2 py-1 text-xs rounded border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary" />
        </div>
      </div>

      <div className="bg-white p-2">
        <canvas ref={canvasRef} width={600} height={160}
          className={`w-full border border-dashed border-gray-200 rounded-lg touch-none ${confirmed ? 'cursor-not-allowed' : 'cursor-crosshair'}`}
          onMouseDown={startDraw} onMouseMove={draw} onMouseUp={stopDraw} onMouseLeave={stopDraw}
          onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={stopDraw} />
      </div>
      <div className="px-4 py-2 flex items-center gap-2 border-t border-border bg-muted/10">
        <button type="button" onClick={clear}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground">
          <Eraser className="w-3.5 h-3.5" /> Effacer
        </button>
        {!confirmed ? (
          <button type="button" onClick={confirm}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors font-medium">
            <Check className="w-3.5 h-3.5" /> Confirmer
          </button>
        ) : (
          <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
            <Check className="w-3.5 h-3.5" /> Signature confirmée
          </span>
        )}
      </div>
      {(meta.email || meta.adresse) && (
        <div className="px-4 py-1.5 text-[10px] text-muted-foreground bg-muted/5 border-t border-border flex gap-4 flex-wrap">
          {meta.adresse && <span>{meta.adresse}</span>}
          {meta.email && <span>{meta.email}</span>}
        </div>
      )}
    </div>
  );
}
