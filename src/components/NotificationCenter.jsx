import { useNotifications } from '../lib/useNotifications';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

const ICONS = {
  success: { icon: CheckCircle2, cls: 'text-green-500' },
  error:   { icon: AlertCircle,  cls: 'text-red-500'   },
  warning: { icon: AlertTriangle,cls: 'text-yellow-500' },
  info:    { icon: Info,          cls: 'text-blue-500'  },
};

const BAR_COLORS = {
  success: 'bg-green-500',
  error:   'bg-red-500',
  warning: 'bg-yellow-500',
  info:    'bg-blue-500',
};

export default function NotificationCenter() {
  const { toasts, remove } = useNotifications();

  return (
    <div
      className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map(({ id, message, type = 'info', duration = 4000 }) => {
        const { icon: Icon, cls } = ICONS[type] ?? ICONS.info;
        return (
          <div
            key={id}
            className="pointer-events-auto bg-card border border-border rounded-xl shadow-xl flex items-start gap-3 px-4 py-3 min-w-[280px] max-w-sm animate-in slide-in-from-right-8 fade-in duration-300 overflow-hidden relative"
            role="alert"
          >
            {/* Progress bar */}
            <span
              className={`absolute bottom-0 left-0 h-0.5 ${BAR_COLORS[type] ?? BAR_COLORS.info} opacity-70`}
              style={{ animation: `shrink ${duration}ms linear forwards` }}
            />
            <Icon className={`w-5 h-5 mt-0.5 flex-shrink-0 ${cls}`} />
            <p className="flex-1 text-sm text-foreground leading-snug">{message}</p>
            <button
              onClick={() => remove(id)}
              className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
      <style>{`
        @keyframes shrink {
          from { width: 100%; }
          to   { width: 0%; }
        }
      `}</style>
    </div>
  );
}