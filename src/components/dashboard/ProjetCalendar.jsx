import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CalendarCheck, Package, Wrench, FileSignature, Eye, ClipboardCheck, AlertTriangle, FileText } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

const TYPE_CONFIG = {
  reunion:     { icon: CalendarCheck, color: 'text-purple-600',  dot: 'bg-purple-500',  label: 'Réunion',     bg: 'bg-purple-50' },
  livrable:    { icon: Package,       color: 'text-violet-600',  dot: 'bg-violet-500',  label: 'Livrable',    bg: 'bg-violet-50' },
  bt:          { icon: Wrench,        color: 'text-orange-600',  dot: 'bg-orange-500',  label: 'Bon de travail', bg: 'bg-orange-50' },
  odcp:        { icon: FileSignature, color: 'text-blue-600',    dot: 'bg-blue-500',    label: 'ODCP',        bg: 'bg-blue-50' },
  observation: { icon: Eye,           color: 'text-teal-600',    dot: 'bg-teal-500',    label: 'Observation', bg: 'bg-teal-50' },
  inspection:  { icon: ClipboardCheck,color: 'text-indigo-600', dot: 'bg-indigo-500',  label: 'Inspection',  bg: 'bg-indigo-50' },
  incident:    { icon: AlertTriangle, color: 'text-red-600',     dot: 'bg-red-500',     label: 'Incident',    bg: 'bg-red-50' },
  daily:       { icon: FileText,      color: 'text-emerald-600', dot: 'bg-emerald-500', label: 'Rapport journalier', bg: 'bg-emerald-50' },
};

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function toDateStr(val) {
  if (!val) return null;
  return new Date(val).toDateString();
}

export default function ProjetCalendar({ projetId }) {
  const today = new Date();
  const [current, setCurrent] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState({
    reunions: [], livrables: [], bts: [], odcps: [],
    observations: [], inspections: [], incidents: [], dailyReports: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projetId) return;
    setLoading(true);
    Promise.all([
      base44.entities.Reunion.filter({ projet_id: projetId }),
      base44.entities.Livrable.filter({ projet_id: projetId }),
      base44.entities.BonTravail.filter({ projet_id: projetId }),
      base44.entities.ODCP.filter({ projet_id: projetId }),
      base44.entities.Observation.filter({ projet_id: projetId }),
      base44.entities.Inspection.filter({ projet_id: projetId }),
      base44.entities.Incident.filter({ projet_id: projetId }),
      base44.entities.DailyReport.filter({ projet_id: projetId }).catch(() => []),
    ]).then(([reunions, livrables, bts, odcps, observations, inspections, incidents, dailyReports]) => {
      setData({ reunions, livrables, bts, odcps, observations, inspections, incidents, dailyReports });
      setLoading(false);
    });
  }, [projetId]);

  // Build events indexed by date string
  const eventsByDay = useMemo(() => {
    const map = {};
    const add = (dateStr, event) => {
      if (!dateStr) return;
      const key = new Date(dateStr).toDateString();
      if (!key || key === 'Invalid Date') return;
      if (!map[key]) map[key] = [];
      map[key].push(event);
    };

    data.reunions.forEach(r => add(r.date_reunion, {
      type: 'reunion', label: r.titre || r.numero || 'Réunion',
      href: `/projets/${projetId}/reunions`, statut: r.statut_formulaire || r.statut,
    }));
    data.livrables.forEach(l => add(l.date_echeance, {
      type: 'livrable', label: l.titre || l.numero || 'Livrable',
      href: `/projets/${projetId}/livrables`, statut: l.statut,
      overdue: l.date_echeance < today.toISOString().slice(0, 10) && l.statut !== 'approuvé' && l.statut !== 'refusé',
    }));
    data.bts.forEach(b => add(b.date_debut || b.created_date, {
      type: 'bt', label: b.titre || b.numero || 'Bon de travail',
      href: `/projets/${projetId}/bt`, statut: b.statut,
    }));
    data.odcps.forEach(o => add(o.date_soumission || o.created_date, {
      type: 'odcp', label: o.titre || o.numero || 'ODCP',
      href: `/projets/${projetId}/odcp`, statut: o.statut,
    }));
    data.observations.forEach(o => add(o.date_observation || o.date_creation || o.created_date, {
      type: 'observation', label: o.titre || o.numero || 'Observation',
      href: `/projets/${projetId}/observations`, statut: o.statut,
    }));
    data.inspections.forEach(i => add(i.date_inspection || i.created_date, {
      type: 'inspection', label: i.titre || i.numero || 'Inspection',
      href: `/projets/${projetId}/inspections`, statut: i.statut,
    }));
    data.incidents.forEach(i => add(i.date_incident || i.created_date, {
      type: 'incident', label: i.titre || i.numero || 'Incident',
      href: `/projets/${projetId}/incidents`, statut: i.statut,
    }));
    data.dailyReports.forEach(d => add(d.date_rapport, {
      type: 'daily', label: d.numero || d.dossier_titre || 'Rapport journalier',
      href: `/projets/${projetId}/dashboard`, statut: d.statut,
    }));

    return map;
  }, [data, projetId]);

  const year = current.getFullYear();
  const month = current.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const selectedKey = selected.toDateString();
  const selectedEvents = eventsByDay[selectedKey] || [];

  // Unique dot types for a day
  const getDotTypes = (events) => [...new Set(events.map(e => e.type))].slice(0, 4);

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Calendar header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="font-semibold text-sm text-foreground">{MONTHS[month]} {year}</span>
        <div className="flex gap-1">
          <button onClick={() => setCurrent(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => { setCurrent(new Date(today.getFullYear(), today.getMonth(), 1)); setSelected(today); }}
            className="px-2 py-1 text-xs rounded-lg hover:bg-muted transition-colors text-primary font-medium">
            Auj.
          </button>
          <button onClick={() => setCurrent(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3">
        {/* Day labels */}
        <div className="grid grid-cols-7 mb-1">
          {DAYS.map(d => (
            <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">{d}</div>
          ))}
        </div>
        {/* Cells */}
        {loading ? (
          <div className="h-40 flex items-center justify-center text-muted-foreground text-xs">Chargement…</div>
        ) : (
          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((day, i) => {
              if (!day) return <div key={`e-${i}`} />;
              const date = new Date(year, month, day);
              const isToday = isSameDay(date, today);
              const isSel = isSameDay(date, selected);
              const events = eventsByDay[date.toDateString()] || [];
              const dotTypes = getDotTypes(events);
              return (
                <button key={day} onClick={() => setSelected(date)}
                  className={`relative flex flex-col items-center py-1.5 rounded-lg text-xs font-medium transition-colors
                    ${isSel ? 'bg-primary text-primary-foreground' : isToday ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-foreground'}`}>
                  {day}
                  {dotTypes.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center">
                      {dotTypes.map(type => (
                        <span key={type} className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-primary-foreground/80' : TYPE_CONFIG[type]?.dot || 'bg-gray-400'}`} />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected day events */}
      <div className="border-t border-border px-4 py-3 min-h-[80px] max-h-72 overflow-y-auto">
        <p className="text-xs font-semibold text-muted-foreground mb-2">
          {selected.toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        {selectedEvents.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-3">
            Aucun formulaire ce jour
          </p>
        ) : (
          <div className="space-y-1.5">
            {selectedEvents.map((ev, i) => {
              const cfg = TYPE_CONFIG[ev.type] || {};
              const Icon = cfg.icon || FileText;
              return (
                <Link key={i} to={ev.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg hover:opacity-90 transition-opacity text-xs ${cfg.bg || 'bg-muted'}`}>
                  <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${cfg.color || 'text-foreground'}`} />
                  <span className={`flex-1 truncate font-medium ${ev.overdue ? 'text-red-600' : 'text-foreground'}`}>
                    {ev.label}
                  </span>
                  <span className="text-[10px] text-muted-foreground flex-shrink-0 capitalize">{cfg.label}</span>
                  {ev.overdue && <span className="text-[10px] text-red-500 font-semibold flex-shrink-0">En retard</span>}
                </Link>
              );
            })}
            <p className="text-[10px] text-muted-foreground text-right pt-1">
              {selectedEvents.length} formulaire{selectedEvents.length > 1 ? 's' : ''}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}