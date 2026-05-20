import { useRef, useState, useEffect } from 'react';
import { X, Eraser, Check, PenTool } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { notify } from '../../lib/useNotifications';

/**
 * SignatureModal — modal universel de signature
 * Ouvrir depuis n'importe quel bouton ✍ dans l'app
 * Props: item, entityName, onClose, onSigned
 */
export function SignatureModal({ item, entityName, onClose, onSigned }) {
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signerName, setSignerName] = useState('');

  useEffect(() => {
    base44.auth.me().then(u => setSignerName(u?.full_name || u?.email || '')).catch(() => {});
  }, []);

  const getPos = (e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if (e.touches) {
      return { x: (e.touches[0].clientX - rect.left) * scaleX, y: (e.touches[0].clientY - rect.top) * scaleY };
    }
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const startDraw = (e) => {
    if (confirmed) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    setDrawing(true);
  };

  const draw = (e) => {
    if (!drawing || confirmed) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const stopDraw = () => setDrawing(false);

  const clear = () => {
    const canvas = canvasRef.current;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    setConfirmed(false);
  };

  const handleConfirm = async () => {
    if (!entityName || !item?.id) return;
    const canvas = canvasRef.current;
    const dataUrl = canvas.toDataURL('image/png');
    const now = new Date().toISOString();
    setSaving(true);
    try {
      const Entity = base44.entities[entityName];
      await Entity.update(item.id, {
        signature_image: dataUrl,
        signature_date: now,
        signature_par: signerName,
        signature_locked: true,
        signature_locked_at: now,
        signature_locked_by: signerName,
      });
      setConfirmed(true);
      notify('Signature enregistrée avec succès.', 'success');
      onSigned?.({ ...item, signature_image: dataUrl, signature_locked: true });
      setTimeout(onClose, 800);
    } catch (e) {
      notify('Erreur lors de la sauvegarde de la signature.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const titre = item?.titre || item?.numero || 'Document';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card rounded-xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <PenTool className="w-5 h-5 text-purple-600" />
            <h2 className="font-semibold text-foreground">Signer le document</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-muted-foreground">
            Document : <span className="font-medium text-foreground">{titre}</span>
          </p>

          <div className="border border-border rounded-xl overflow-hidden bg-white">
            <canvas
              ref={canvasRef}
              width={560}
              height={160}
              className={`w-full touch-none ${confirmed ? 'cursor-not-allowed opacity-70' : 'cursor-crosshair'}`}
              onMouseDown={startDraw}
              onMouseMove={draw}
              onMouseUp={stopDraw}
              onMouseLeave={stopDraw}
              onTouchStart={startDraw}
              onTouchMove={draw}
              onTouchEnd={stopDraw}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <button onClick={clear} disabled={confirmed}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground disabled:opacity-40">
                <Eraser className="w-3.5 h-3.5" /> Effacer
              </button>
            </div>
            {confirmed ? (
              <span className="flex items-center gap-1.5 text-sm text-green-600 font-medium">
                <Check className="w-4 h-4" /> Signature confirmée
              </span>
            ) : (
              <button onClick={handleConfirm} disabled={saving}
                className="flex items-center gap-1.5 px-4 py-1.5 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700 transition-colors font-medium disabled:opacity-50">
                <Check className="w-3.5 h-3.5" /> {saving ? 'Enregistrement…' : 'Confirmer'}
              </button>
            )}
          </div>

          {signerName && (
            <p className="text-xs text-muted-foreground text-center">
              Signé par : <span className="font-medium">{signerName}</span> · {new Date().toLocaleDateString('fr-CA')} {new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}