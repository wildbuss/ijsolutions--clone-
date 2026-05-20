import { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const COLORS = {
  planifiee: 'bg-blue-500',
  en_cours: 'bg-orange-500',
  completee: 'bg-green-500'
};

const DAYS_TO_SHOW = 120;
const PX_PER_DAY = 50;
const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

export default function TimelineView({ taches, onUpdateTask, onDeleteTask }) {
  const [startDate, setStartDate] = useState(() => {
    if (taches.length === 0) return new Date();
    const dates = taches.map(t => new Date(t.date_debut));
    const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
    minDate.setDate(minDate.getDate() - 5);
    return minDate;
  });
  
  // Ne réinitialiser startDate que si tâches est vide et startDate date d'aujourd'hui
  useEffect(() => {
    if (taches.length === 0 && startDate.toDateString() === new Date().toDateString()) {
      setStartDate(new Date());
    }
  }, []);
  
  const scrollRef = useRef(null);

  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + DAYS_TO_SHOW);

  const getTaskPosition = (task) => {
    const taskStart = new Date(task.date_debut);
    const taskEnd = new Date(task.date_fin);
    
    // Normaliser les dates pour éviter les décalages timezone
    taskStart.setHours(0, 0, 0, 0);
    taskEnd.setHours(0, 0, 0, 0);
    const normalStart = new Date(startDate);
    normalStart.setHours(0, 0, 0, 0);
    
    const dayDiff = Math.floor((taskStart - normalStart) / (1000 * 60 * 60 * 24));
    const left = Math.max(0, dayDiff * PX_PER_DAY);
    const daysSpan = Math.ceil((taskEnd - taskStart) / (1000 * 60 * 60 * 24));
    const width = Math.max(PX_PER_DAY, daysSpan * PX_PER_DAY);
    
    return { left, width };
  };

  const generateDays = () => {
    const days = [];
    for (let i = 0; i < DAYS_TO_SHOW; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      days.push(d);
    }
    return days;
  };

  const days = generateDays();
  const timelineWidth = DAYS_TO_SHOW * PX_PER_DAY;

  // Filtrer les tâches visibles dans la plage de dates
  const visibleTaches = taches.filter(task => {
    const taskEnd = new Date(task.date_fin);
    taskEnd.setHours(0, 0, 0, 0);
    return taskEnd >= startDate;
  });

  const handlePrev = () => {
    const newDate = new Date(startDate);
    newDate.setDate(newDate.getDate() - 30);
    setStartDate(newDate);
  };

  const handleNext = () => {
    const newDate = new Date(startDate);
    newDate.setDate(newDate.getDate() + 30);
    setStartDate(newDate);
  };

  return (
    <div className="space-y-4">
      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={handlePrev}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border hover:bg-muted transition-colors text-sm"
        >
          <ChevronLeft className="w-4 h-4" />
          Précédent
        </button>
        <p className="text-sm text-muted-foreground">
          {startDate.toLocaleDateString('fr-CA')} → {endDate.toLocaleDateString('fr-CA')}
        </p>
        <button
          type="button"
          onClick={handleNext}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border hover:bg-muted transition-colors text-sm"
        >
          Suivant
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Timeline */}
      <div className="border border-border rounded-lg overflow-hidden bg-card flex flex-col h-[700px]">
        {/* Month Row - Fixed */}
        <div className="flex border-b border-border bg-muted/50 flex-shrink-0">
          <div className="flex-1 overflow-hidden">
            <div className="flex" style={{ width: timelineWidth }}>
              {(() => {
                const months = [];
                let currentMonth = null;
                let monthStart = 0;

                days.forEach((day, i) => {
                  const month = day.getMonth();
                  const year = day.getFullYear();
                  const key = `${year}-${month}`;

                  if (key !== currentMonth) {
                    if (currentMonth !== null) {
                      months.push({ month: currentMonth, start: monthStart, width: (i - monthStart) * PX_PER_DAY });
                    }
                    currentMonth = key;
                    monthStart = i;
                  }
                });

                if (currentMonth !== null) {
                  months.push({ month: currentMonth, start: monthStart, width: (days.length - monthStart) * PX_PER_DAY });
                }

                return months.map((m, i) => {
                  const [year, month] = m.month.split('-');
                  return (
                    <div
                      key={i}
                      style={{ minWidth: m.width, width: m.width }}
                      className="border-r border-border px-2 py-2 text-xs font-bold text-foreground text-center flex-shrink-0 whitespace-nowrap"
                    >
                      {MONTHS[parseInt(month)]} {year}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>

        {/* Day Header Row - Fixed */}
        <div className="flex border-b border-border bg-muted/30 flex-shrink-0">
          <div className="flex-1 overflow-hidden">
            <div className="flex" style={{ width: timelineWidth }}>
              {days.map((day, i) => (
                <div
                  key={i}
                  style={{ width: PX_PER_DAY }}
                  className="border-r border-border px-1 py-2 text-center text-[10px] font-medium text-muted-foreground flex-shrink-0"
                >
                  <div className="font-bold">{day.toLocaleDateString('fr-CA', { weekday: 'narrow' }).toUpperCase()}</div>
                  <div>{day.getDate()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Body - Scrollable */}
        <div ref={scrollRef} className="flex-1 overflow-auto">
          <div className="flex">
            {/* Timeline bars */}
            <div className="flex-1 overflow-hidden">
              <div style={{ width: timelineWidth }}>
                {visibleTaches.map((task) => {
                  const { left, width } = getTaskPosition(task);
                  return (
                    <div
                      key={task.id}
                      className="relative border-b border-border/50 py-3 px-2"
                      style={{ height: '72px' }}
                    >
                      <div
                        style={{
                          left: `${left}px`,
                          width: `${width}px`
                        }}
                        className={`absolute h-12 rounded-lg ${COLORS[task.statut] || COLORS.planifiee} hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing shadow-md group flex items-center justify-center text-xs font-bold text-white truncate px-2 top-1.5`}
                        title={task.titre}
                        onMouseDown={(e) => {
                          if (e.button !== 0) return;
                          e.preventDefault();
                          const startX = e.clientX;

                          const handleMove = (ev) => {
                            const deltaX = ev.clientX - startX;
                            const dayOffset = Math.round(deltaX / PX_PER_DAY);

                            const newStart = new Date(task.date_debut);
                            const newEnd = new Date(task.date_fin);
                            newStart.setDate(newStart.getDate() + dayOffset);
                            newEnd.setDate(newEnd.getDate() + dayOffset);

                            onUpdateTask({
                              ...task,
                              date_debut: newStart.toISOString().split('T')[0],
                              date_fin: newEnd.toISOString().split('T')[0]
                            });
                          };

                          const handleUp = () => {
                            document.removeEventListener('mousemove', handleMove);
                            document.removeEventListener('mouseup', handleUp);
                          };

                          document.addEventListener('mousemove', handleMove);
                          document.addEventListener('mouseup', handleUp);
                        }}
                      >
                        {task.titre}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>


    </div>
  );
}