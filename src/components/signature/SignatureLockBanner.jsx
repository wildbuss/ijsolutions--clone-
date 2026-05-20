import { ShieldCheck, Lock } from 'lucide-react';

/**
 * Bannière affichée sur tout document signé et verrouillé.
 * signataires: [{key, label, value}] — les signatures existantes
 */
export default function SignatureLockBanner({ signataires = [] }) {
  const signed = signataires.filter(s => !!s.value);
  if (signed.length === 0) return null;

  return (
    <div className="flex items-start gap-3 px-4 py-3 bg-green-50 border border-green-200 rounded-xl mb-4">
      <ShieldCheck className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-green-800 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" /> Document signé — modifications verrouillées
        </p>
        <div className="flex flex-wrap gap-3 mt-1.5">
          {signed.map(s => (
            <div key={s.key} className="flex items-center gap-2">
              <span className="text-xs text-green-700 font-medium">{s.label} :</span>
              <img src={s.value} alt={s.label} className="h-8 border border-green-200 rounded bg-white px-1" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}