import { useState, useEffect } from 'react';
import { stripHtml } from '@/lib/utils';
import { Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ChevronLeft, ChevronRight, ClipboardCheck, Eye, AlertTriangle, Calendar, FileSignature, Wrench, Package, CalendarCheck, FileText } from 'lucide-react';

const MONTHS_FR = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const DAYS_FR = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];

const EVENT_CONFIG = {
  inspection:  { icon: ClipboardCheck, bg: 'bg-indigo-100',  text: 'text-indigo-700',  dot: 'bg-indigo-400',  label: 'Inspection' },
  observation: { icon: Eye,            bg: 'bg-teal-100',    text: 'text-teal-700',    dot: 'bg-teal-400',    label: 'Observation' },
  incident:    { icon: AlertTriangle,  bg: 'bg-red-100',     text: 'text-red-700',     dot: 'bg-red-400',     label: 'Incident' },
  reunion:     { icon: CalendarCheck,  bg: 'bg-purple-100',  text: 'text-purple-700',  dot: 'bg-purple-400',  label: 'Réunion' },
  odcp:        { icon: FileSignature,  bg: 'bg-blue-100',    text: 'text-blue-700',    dot: 'bg-blue-400',    label: 'ODCP' },
  bt:          { icon: Wrench,         bg: 'bg-amber-100',   text: 'text-amber-700',   dot: 'bg-amber-400',   label: 'BT' },
  livrable:    { icon: Package,        bg: 'bg-violet-100',  text: 'text-violet-700',  dot: 'bg-violet-400',  label: 'Livrable' },
  daily:       { icon: FileText,       bg: 'bg-emerald-100', text: 'text-emerald-700', dot: 'bg-emerald-400', label: 'Rapport journalier' },
};

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function isoDate(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export default function SSTECalendrier() {
  const today = new Date();
  const navigate = useNavigate();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(''); // '' | 'inspection' | 'observation' | 'incident' | 'reunion' | 'odcp' | 'bt' | 'livrable'

  const load = async () => {
    setLoading(true);
    const [inspections, observations, incidents, reunions, odcps, bts, livrables, dailyReports] = await Promise.all([
      base44.entities.Inspection.list('-created_date', 500),
      base44.entities.Observation.list('-created_date', 500),
      base44.entities.Incident.list('-created_date', 500),
      base44.entities.Reunion.list('-created_date', 200),
      base44.entities.ODCP.list('-created_date', 200),
      base44.entities.BonTravail.list('-created_date', 200),
      base44.entities.Livrable.list('-created_date', 200),
      base44.entities.DailyReport.list('-created_date', 200).catch(() => []),
    ]);
    const all = [
      ...inspections.filter(i => i.date_inspection).map(i => ({ ...i, _type: 'inspection', _date: i.date_inspection })),
      ...observations.filter(o => o.date_echeance || o.date_observation).map(o => ({ ...o, _type: 'observation', _date: o.date_echeance || o.date_observation })),
      ...incidents.filter(i => i.date_incident).map(i => ({ ...i, _type: 'incident', _date: i.date_incident })),
      ...reunions.filter(r => r.date_reunion).map(r => ({ ...r, _type: 'reunion', _date: r.date_reunion })),
      ...odcps.filter(o => o.date_soumission).map(o => ({ ...o, _type: 'odcp', _date: o.date_soumission })),
      ...bts.filter(b => b.date_travaux).map(b => ({ ...b, _type: 'bt', _date: b.date_travaux })),
      ...livrables.filter(l => l.date_echeance || l.soumettre_avant).map(l => ({ ...l, _type: 'livrable', _date: l.soumettre_avant || l.date_echeance })),
      ...dailyReports.filter(d => d.date_rapport).map(d => ({ ...d, _type: 'daily', _date: d.date_rapport })),
    ];
    setEvents(all);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); setSelected(null); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); setSelected(null); };

  // Build calendar grid
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const getEventsForDay = (day) => {
    if (!day) return [];
    const ds = isoDate(year, month, day);
    return events.filter(e => e._date === ds && (!filter || e._type === filter));
  };

  const selectedDateStr = selected ? isoDate(year, month, selected) : null;
  const selectedEvents = selected ? getEventsForDay(selected) : [];

  const isToday = (day) => day && sameDay(new Date(year, month, day), today);
  const isPast = (day) => day && new Date(year, month, day) < new Date(today.getFullYear(), today.getMonth(), today.getDate());

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors" title="Retour">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
          <Calendar className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Calendrier global</h1>
          <p className="text-xs text-muted-foreground">Tous les modules — SSTE & Gestion</p>
        </div>
        </div>
        <div className="sm:ml-auto flex items-center gap-2">
          {/* Filter */}
            <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1 flex-wrap">
              {['', 'inspection', 'observation', 'incident', 'reunion', 'odcp', 'bt', 'livrable', 'daily'].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${filter === f ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
                  {f === '' ? 'Tout' : EVENT_CONFIG[f]?.label + (f === 'daily' ? 's' : 's')}
                </button>
              ))}
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Calendar */}
        <div className="lg:col-span-2 bg-card rounded-xl border border-border overflow-hidden">
          {/* Month nav */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-border">
            <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="font-semibold text-foreground">{MONTHS_FR[month]} {year}</h2>
            <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-border">
            {DAYS_FR.map(d => (
              <div key={d} className="py-2 text-center text-xs font-semibold text-muted-foreground">{d}</div>
            ))}
          </div>

          {/* Grid */}
          {loading ? (
            <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Chargement…</div>
          ) : (
            <div className="grid grid-cols-7">
              {cells.map((day, idx) => {
                const dayEvents = getEventsForDay(day);
                const isSelected = day && selected === day;
                const todayDay = isToday(day);
                const past = isPast(day);
                return (
                  <div
                    key={idx}
                    onClick={() => day && setSelected(isSelected ? null : day)}
                    className={`min-h-[48px] p-1.5 border-b border-r border-border cursor-pointer transition-colors
                      ${!day ? 'bg-muted/20' : ''}
                      ${isSelected ? 'bg-primary/5 ring-1 ring-inset ring-primary' : day ? 'hover:bg-muted/40' : ''}
                    `}
                  >
                    {day && (
                      <>
                        <div className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-semibold mb-1
                          ${todayDay ? 'bg-primary text-primary-foreground' : past ? 'text-muted-foreground' : 'text-foreground'}`}>
                          {day}
                        </div>
                        <div className="space-y-0.5">
                          {dayEvents.slice(0, 3).map((ev, i) => {
                            const cfg = EVENT_CONFIG[ev._type];
                            return (
                              <div key={i} className={`flex items-center gap-1 px-1 py-0.5 rounded text-xs font-medium truncate ${cfg.bg} ${cfg.text}`}>
                                <cfg.icon className="w-2.5 h-2.5 flex-shrink-0" />
                                <span className="truncate">{stripHtml(ev.titre || '')}</span>
                              </div>
                            );
                          })}
                          {dayEvents.length > 3 && (
                            <div className="text-xs text-muted-foreground pl-1">+{dayEvents.length - 3} de plus</div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Side panel */}
        <div className="space-y-4">
          {/* Legend */}
          <div className="bg-card rounded-xl border border-border p-4">
            <h3 className="font-semibold text-sm text-foreground mb-3">Légende</h3>
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
              {Object.entries(EVENT_CONFIG).map(([key, cfg]) => (
                <div key={key} className="flex items-center gap-1.5 text-xs">
                  <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                  <span className="text-muted-foreground">{cfg.label}s</span>
                </div>
              ))}
              </div>
            </div>
          </div>

          {/* Selected day events */}
          {selected ? (
            <div className="bg-card rounded-xl border border-border p-4">
              <h3 className="font-semibold text-sm text-foreground mb-3">
                {selected} {MONTHS_FR[month]} {year}
              </h3>
              {selectedEvents.length === 0 ? (
                <p className="text-xs text-muted-foreground">Aucun événement ce jour.</p>
              ) : (
                <div className="space-y-2">
                  {selectedEvents.map(ev => {
                    const cfg = EVENT_CONFIG[ev._type];
                    return (
                      <div key={ev.id} className={`p-3 rounded-lg ${cfg.bg}`}>
                        <div className="flex items-center gap-2 mb-1">
                          <cfg.icon className={`w-3.5 h-3.5 ${cfg.text}`} />
                          <span className={`text-xs font-semibold uppercase tracking-wide ${cfg.text}`}>{cfg.label}</span>
                        </div>
                        <div className={`text-sm font-medium ${cfg.text}`}>{stripHtml(ev.titre || '')}</div>
                        {ev.lieu && <div className="text-xs opacity-75 mt-0.5">{ev.lieu}</div>}
                        {ev.statut && <div className="text-xs opacity-75">{ev.statut}</div>}
                        {ev.inspecteur && <div className="text-xs opacity-75">Inspecteur : {ev.inspecteur}</div>}
                        {ev.rapporte_par && <div className="text-xs opacity-75">Par : {ev.rapporte_par}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-card rounded-xl border border-border p-4">
              <h3 className="font-semibold text-sm text-foreground mb-1">Ce mois-ci</h3>
              {(() => {
                const monthEvents = events.filter(e => {
                  const d = e._date;
                  if (!d) return false;
                  const [y, m] = d.split('-').map(Number);
                  return y === year && m - 1 === month;
                });
                const counts = { inspection: 0, observation: 0, incident: 0, reunion: 0, odcp: 0, bt: 0, livrable: 0, daily: 0 };
                monthEvents.forEach(e => { if (counts[e._type] !== undefined) counts[e._type]++; });
                return (
                  <div className="space-y-2 mt-2">
                    {Object.entries(counts).map(([type, count]) => {
                      const cfg = EVENT_CONFIG[type];
                      return (
                        <div key={type} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <div className={`w-2.5 h-2.5 rounded-full ${cfg.dot}`} />
                            <span className="text-muted-foreground">{cfg.label}s</span>
                          </div>
                          <span className="font-semibold text-foreground">{count}</span>
                        </div>
                      );
                    })}
                    <div className="pt-2 border-t border-border flex items-center justify-between text-sm">
                      <span className="text-muted-foreground font-medium">Total</span>
                      <span className="font-bold text-foreground">{monthEvents.length}</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Quick links */}
          <div className="bg-card rounded-xl border border-border p-4">
            <h3 className="font-semibold text-sm text-foreground mb-3">Accès rapide</h3>
            <div className="space-y-1">
              {[
                { to: '/inspections', icon: ClipboardCheck, label: 'Inspections', color: 'text-indigo-600' },
                { to: '/observations', icon: Eye, label: 'Observations', color: 'text-teal-600' },
                { to: '/incidents', icon: AlertTriangle, label: 'Incidents', color: 'text-red-600' },
                { to: '/reunions', icon: CalendarCheck, label: 'Réunions', color: 'text-purple-600' },
                { to: '/odcp', icon: FileSignature, label: 'ODCP', color: 'text-blue-600' },
                { to: '/bt', icon: Wrench, label: 'Billets de temps et matériaux', color: 'text-amber-600' },
                { to: '/livrables', icon: Package, label: 'Livrables', color: 'text-violet-600' },
                { to: '/finance', icon: FileText, label: 'Rapports journaliers', color: 'text-emerald-600' },
              ].map(({ to, icon: Icon, label, color }) => (
                <Link key={to} to={to} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted transition-colors text-sm text-muted-foreground hover:text-foreground">
                  <Icon className={`w-4 h-4 ${color}`} />
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}