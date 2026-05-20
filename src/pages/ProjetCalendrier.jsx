import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { stripHtml } from '@/lib/utils';
import { base44 } from '@/api/base44Client';
import { ChevronLeft, ChevronRight, ClipboardCheck, Eye, AlertTriangle, Calendar, FileSignature, Wrench, Package, CalendarCheck, FileText, LayoutGrid, Truck } from 'lucide-react';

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
  tache:       { icon: LayoutGrid,     bg: 'bg-sky-100',     text: 'text-sky-700',     dot: 'bg-sky-400',     label: 'Tâche' },
  livraison:   { icon: Truck,          bg: 'bg-orange-100',  text: 'text-orange-700',  dot: 'bg-orange-400',  label: 'Livraison' },
};

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function isoDate(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export default function ProjetCalendrier() {
  const { id } = useParams();
  const today = new Date();
  const [projet, setProjet] = useState(null);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selected, setSelected] = useState(null);
  const [events, setEvents] = useState([]);
  const [taches, setTaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const projets = await base44.entities.Projet.list();
      const proj = projets.find(p => p.id === id);
      setProjet(proj || null);

      const [inspections, observations, incidents, reunions, odcps, bts, livrables, dailyReports, tachesList, livraisons] = await Promise.all([
        base44.entities.Inspection.filter({ projet_id: id }).catch(() => []),
        base44.entities.Observation.filter({ projet_id: id }).catch(() => []),
        base44.entities.Incident.filter({ projet_id: id }).catch(() => []),
        base44.entities.Reunion.filter({ projet_id: id }).catch(() => []),
        base44.entities.ODCP.filter({ projet_id: id }).catch(() => []),
        base44.entities.BonTravail.filter({ projet_id: id }).catch(() => []),
        base44.entities.Livrable.filter({ projet_id: id }).catch(() => []),
        base44.entities.DailyReport.filter({ projet_id: id }).catch(() => []),
        base44.entities.TachePlanification.filter({ projet_id: id }).catch(() => []),
        base44.entities.Livraison.filter({ projet_id: id }).catch(() => []),
      ]);

      // Tâches avec dates début ET fin (apparaissent sur les deux jours clés)
      const tachesEvents = [];
      tachesList.forEach(t => {
        if (t.date_debut) tachesEvents.push({ ...t, _type: 'tache', _date: t.date_debut, _role: 'debut' });
        if (t.date_fin)   tachesEvents.push({ ...t, _type: 'tache', _date: t.date_fin,   _role: 'fin' });
      });

      const all = [
        ...inspections.filter(i => i.date_inspection).map(i => ({ ...i, _type: 'inspection', _date: i.date_inspection })),
        ...observations.filter(o => o.date_echeance || o.date_observation).map(o => ({ ...o, _type: 'observation', _date: o.date_echeance || o.date_observation })),
        ...incidents.filter(i => i.date_incident).map(i => ({ ...i, _type: 'incident', _date: i.date_incident })),
        ...reunions.filter(r => r.date_reunion).map(r => ({ ...r, _type: 'reunion', _date: r.date_reunion })),
        ...odcps.filter(o => o.date_soumission).map(o => ({ ...o, _type: 'odcp', _date: o.date_soumission })),
        ...bts.filter(b => b.date_travaux).map(b => ({ ...b, _type: 'bt', _date: b.date_travaux })),
        ...livrables.filter(l => l.date_echeance || l.soumettre_avant).map(l => ({ ...l, _type: 'livrable', _date: l.soumettre_avant || l.date_echeance })),
        ...dailyReports.filter(d => d.date_rapport).map(d => ({ ...d, _type: 'daily', _date: d.date_rapport })),
        ...tachesEvents,
        ...livraisons.filter(l => l.date_livraison_prevue).map(l => ({ ...l, titre: l.numero_bon + ' — ' + l.titre, _type: 'livraison', _date: l.date_livraison_prevue })),
      ];
      setEvents(all);
      setTaches(tachesList.filter(t => t.date_debut && t.date_fin));
    } catch (err) {
      console.error('[ProjetCalendrier load]', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); setSelected(null); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); setSelected(null); };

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
        <Link to={`/projets/${id}/detail`} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="w-4 h-4" /> Retour
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Calendrier du projet</h1>
            {projet && <p className="text-xs text-muted-foreground">{projet.display_name || projet.nom}</p>}
          </div>
        </div>
        <div className="sm:ml-auto flex items-center gap-1 bg-muted/50 rounded-lg p-1 flex-wrap">
          {['', 'tache', 'livraison', 'inspection', 'observation', 'incident', 'reunion', 'odcp', 'bt', 'livrable', 'daily'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${filter === f ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
              {f === '' ? 'Tout' : EVENT_CONFIG[f]?.label}
            </button>
          ))}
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
                            <div className="text-xs text-muted-foreground pl-1">+{dayEvents.length - 3}</div>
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

          {/* Planning Gantt des tâches */}
          {taches.length > 0 && (() => {
            const monthStart = isoDate(year, month, 1);
            const monthEnd   = isoDate(year, month, new Date(year, month + 1, 0).getDate());
            const visible = taches.filter(t => t.date_fin >= monthStart && t.date_debut <= monthEnd);
            if (visible.length === 0) return null;
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const dayPct = (dateStr) => {
              const d = new Date(dateStr + 'T12:00:00');
              return Math.min(100, Math.max(0, ((d.getDate() - 1) / daysInMonth) * 100));
            };
            const widthPct = (t) => {
              const start = t.date_debut < monthStart ? monthStart : t.date_debut;
              const end   = t.date_fin   > monthEnd   ? monthEnd   : t.date_fin;
              const s = new Date(start + 'T12:00:00').getDate();
              const e = new Date(end   + 'T12:00:00').getDate();
              return Math.max(2, ((e - s + 1) / daysInMonth) * 100);
            };
            const STATUT_COLOR = { planifiee: 'bg-sky-400', en_cours: 'bg-orange-400', completee: 'bg-green-500' };
            return (
              <div className="bg-card rounded-xl border border-border p-4">
                <h3 className="font-semibold text-sm text-foreground mb-3 flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4 text-sky-500" /> Planning tâches — {MONTHS_FR[month]}
                </h3>
                <div className="space-y-2">
                  {visible.slice(0, 8).map(t => (
                    <div key={t.id}>
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs text-foreground font-medium truncate flex-1 pr-2">{t.titre}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                          t.statut === 'completee' ? 'bg-green-100 text-green-700' :
                          t.statut === 'en_cours'  ? 'bg-orange-100 text-orange-700' :
                          'bg-sky-100 text-sky-700'}`}>
                          {t.statut === 'completee' ? 'Terminé' : t.statut === 'en_cours' ? 'En cours' : 'Planifiée'}
                        </span>
                      </div>
                      <div className="relative h-3 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`absolute h-full rounded-full ${STATUT_COLOR[t.statut] || 'bg-sky-400'} opacity-80`}
                          style={{ left: dayPct(t.date_debut < monthStart ? monthStart : t.date_debut) + '%', width: widthPct(t) + '%' }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                        <span>{t.date_debut}</span><span>{t.date_fin}</span>
                      </div>
                    </div>
                  ))}
                  {visible.length > 8 && <p className="text-xs text-muted-foreground text-center">+{visible.length - 8} autres tâches</p>}
                </div>
              </div>
            );
          })()}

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
                        {ev._role && <div className="text-xs opacity-75 font-semibold mt-0.5">{ev._role === 'debut' ? '▶ Début de tâche' : '■ Fin de tâche'}</div>}
                        {ev.fournisseur && <div className="text-xs opacity-75 mt-0.5">Fournisseur : {ev.fournisseur}</div>}
                        {ev.lieu && <div className="text-xs opacity-75 mt-0.5">{ev.lieu}</div>}
                        {ev.statut && !ev._role && <div className="text-xs opacity-75">{ev.statut}</div>}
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
                const counts = { tache: 0, livraison: 0, inspection: 0, observation: 0, incident: 0, reunion: 0, odcp: 0, bt: 0, livrable: 0, daily: 0 };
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
        </div>
      </div>
    </div>
  );
}