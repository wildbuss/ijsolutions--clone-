import { useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarCheck, Package, Clock, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { stripHtmlTags } from '../../lib/htmlUtils';

const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

export default function DashboardCalendar({ reunions = [], livrables = [] }) {
  const today = new Date();
  const [current, setCurrent] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(today);

  const year = current.getFullYear();
  const month = current.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prev = () => setCurrent(new Date(year, month - 1, 1));
  const next = () => setCurrent(new Date(year, month + 1, 1));

  // stripHtmlTags sur tous les labels — évite les balises brutes dans le calendrier
  const eventsByDay = {};
  reunions.forEach(r => {
    const dateStr = r.date_reunion || r.date_heure;
    if (!dateStr) return;
    const d = new Date(dateStr).toDateString();
    if (!eventsByDay[d]) eventsByDay[d] = [];
    eventsByDay[d].push({ type: 'reunion', label: stripHtmlTags(r.titre) || r.numero || 'Réunion', id: r.id, href: '/reunions' });
  });
  livrables.forEach(l => {
    if (!l.date_echeance) return;
    const d = new Date(l.date_echeance).toDateString();
    if (!eventsByDay[d]) eventsByDay[d] = [];
    const overdue = new Date(l.date_echeance) < today && l.statut !== 'approuvé';
    eventsByDay[d].push({ type: 'livrable', label: stripHtmlTags(l.titre) || l.numero || 'Livrable', id: l.id, href: '/livrables', overdue });
  });

  const selectedEvents = eventsByDay[selected.toDateString()] || [];

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="font-semibold text-sm text-foreground">{MONTHS[month]} {year}</span>
        <div className="flex gap-1">
          <button onClick={prev} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => { setCurrent(new Date(today.getFullYear(), today.getMonth(), 1)); setSelected(today); }}
            className="px-2 py-1 text-xs rounded-lg hover:bg-muted transition-colors text-primary font-medium">
            Auj.
          </button>
          <button onClick={next} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3">
        <div className="grid grid-cols-7 mb-1">
          {DAYS.map(d => (
            <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {cells.map((day, i) => {
            if (!day) return <div key={`e-${i}`} />;
            const date = new Date(year, month, day);
            const isToday = isSameDay(date, today);
            const isSel = isSameDay(date, selected);
            const events = eventsByDay[date.toDateString()] || [];
            const hasReunion = events.some(e => e.type === 'reunion');
            const hasLivrable = events.some(e => e.type === 'livrable');
            const hasOverdue = events.some(e => e.overdue);
            return (
              <button key={day} onClick={() => setSelected(date)}
                className={`relative flex flex-col items-center py-1.5 rounded-lg text-xs font-medium transition-colors
                  ${isSel ? 'bg-primary text-primary-foreground' : isToday ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-foreground'}`}>
                {day}
                {events.length > 0 && (
                  <div className="flex gap-0.5 mt-0.5">
                    {hasReunion && <span className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-primary-foreground' : 'bg-purple-500'}`} />}
                    {hasLivrable && <span className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-primary-foreground' : hasOverdue ? 'bg-red-500' : 'bg-teal-500'}`} />}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border px-4 py-3 min-h-[80px]">
        {selectedEvents.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-2">
            {isSameDay(selected, today) ? "Rien de prévu aujourd'hui" : 'Aucun événement ce jour'}
          </p>
        ) : (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              {selected.toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            {selectedEvents.map((ev, i) => (
              <Link key={i} to={ev.href}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors text-xs">
                {ev.type === 'reunion'
                  ? <CalendarCheck className="w-3.5 h-3.5 text-purple-500 flex-shrink-0" />
                  : ev.type === 'bt'
                  ? <Wrench className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                  : <Package className={`w-3.5 h-3.5 flex-shrink-0 ${ev.overdue ? 'text-red-500' : 'text-teal-500'}`} />}
                <span className={`truncate ${ev.overdue ? 'text-red-600 font-medium' : 'text-foreground'}`}>{ev.label}</span>
                {ev.overdue && <span className="ml-auto text-red-500 text-xs flex-shrink-0">En retard</span>}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
