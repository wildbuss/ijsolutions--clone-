import { Link } from 'react-router-dom';
import { FileSignature, Wrench, CalendarCheck, Package, AlertTriangle,
  TrendingUp, Clock, CheckCircle2, DollarSign } from 'lucide-react';

const fmt = (n) => n?.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }) ?? '0 $';

export default function DashboardKPIs({ stats, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-card rounded-xl border border-border p-4 animate-pulse">
            <div className="w-9 h-9 rounded-lg bg-muted mb-3" />
            <div className="h-7 bg-muted rounded w-16 mb-1" />
            <div className="h-3 bg-muted rounded w-24" />
          </div>
        ))}
      </div>
    );
  }

  const cards = [
    {
      label: 'ODCP actifs',
      value: stats.odcp,
      sub: stats.odcpMontant > 0 ? fmt(stats.odcpMontant) : null,
      icon: FileSignature,
      color: 'text-blue-600', bg: 'bg-blue-100',
      href: '/odcp',
      alert: null,
    },
    {
      label: 'Bons de travail',
      value: stats.bt,
      sub: stats.btMontant > 0 ? fmt(stats.btMontant) : null,
      icon: Wrench,
      color: 'text-orange-600', bg: 'bg-orange-100',
      href: '/bt',
      alert: null,
    },
    {
      label: 'Livrables',
      value: stats.livrables,
      sub: stats.livrablesRetard > 0 ? `${stats.livrablesRetard} en retard` : 'À jour',
      icon: Package,
      color: stats.livrablesRetard > 0 ? 'text-red-600' : 'text-teal-600',
      bg: stats.livrablesRetard > 0 ? 'bg-red-100' : 'bg-teal-100',
      href: '/livrables',
      alert: stats.livrablesRetard > 0,
    },
    {
      label: 'Réunions',
      value: stats.reunions,
      sub: stats.reunionsCeMois > 0 ? `${stats.reunionsCeMois} ce mois` : null,
      icon: CalendarCheck,
      color: 'text-purple-600', bg: 'bg-purple-100',
      href: '/reunions',
      alert: null,
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map(({ label, value, sub, icon: Icon, color, bg, href, alert }) => (
        <Link key={href} to={href}
          className="group bg-card rounded-xl border border-border p-4 hover:shadow-md transition-all hover:-translate-y-0.5 relative overflow-hidden">
          {alert && (
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          )}
          <div className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center mb-3`}>
            <Icon className={`w-5 h-5 ${color}`} />
          </div>
          <div className={`text-2xl font-bold ${color}`}>{value}</div>
          <div className="text-xs font-medium text-foreground mt-0.5">{label}</div>
          {sub && (
            <div className={`text-xs mt-1 ${alert ? 'text-red-600 font-medium' : 'text-muted-foreground'}`}>{sub}</div>
          )}
          <div className="mt-2 pt-2 border-t border-border opacity-0 group-hover:opacity-100 transition-opacity">
            <span className="text-xs text-primary font-medium">Accéder →</span>
          </div>
        </Link>
      ))}
    </div>
  );
}