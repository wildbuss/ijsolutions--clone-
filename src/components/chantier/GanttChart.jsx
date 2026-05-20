import { useState, useRef, useEffect } from 'react';
import { GripHorizontal, ChevronDown } from 'lucide-react';

const COLORS = {
  planifiee: 'bg-blue-500',
  en_cours: 'bg-orange-500',
  completee: 'bg-green-500'
};

const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

export default function GanttChart({ taches, onUpdateTask, onDeleteTask }) {
  const [draggedTask, setDraggedTask] = useState(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [resizingTask, setResizingTask] = useState(null);
  const containerRef = useRef(null);

  if (!taches || taches.length === 0) return null;

  // Déterminer la plage de dates
  const dates = taches.flatMap(t => [new Date(t.date_debut), new Date(t.date_fin)]);
  const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
  const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));

  // Ajouter une marge
  minDate.setDate(minDate.getDate() - 5);
  maxDate.setDate(maxDate.getDate() + 5);

  const totalDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24));
  const pixelsPerDay = 30;
  const totalWidth = totalDays * pixelsPerDay;

  const getTaskPosition = (task) => {
    const start = new Date(task.date_debut);
    const end = new Date(task.date_fin);
    const left = Math.floor((start - minDate) / (1000 * 60 * 60 * 24)) * pixelsPerDay;
    const width = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) * pixelsPerDay || pixelsPerDay;
    return { left, width };
  };

  const handleMouseDown = (e, task, type = 'move') => {
    e.preventDefault();
    const container = containerRef.current;
    const startX = e.clientX;
    const startScrollLeft = container.scrollLeft;
    const { left, width } = getTaskPosition(task);

    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const dayOffset = Math.round(deltaX / pixelsPerDay);

      if (type === 'move') {
        const newStart = new Date(task.date_debut);
        const newEnd = new Date(task.date_fin);
        newStart.setDate(newStart.getDate() + dayOffset);
        newEnd.setDate(newEnd.getDate() + dayOffset);
        
        onUpdateTask({
          ...task,
          date_debut: newStart.toISOString().split('T')[0],
          date_fin: newEnd.toISOString().split('T')[0]
        });
      } else if (type === 'resize') {
        const newEnd = new Date(task.date_fin);
        newEnd.setDate(newEnd.getDate() + dayOffset);
        
        if (newEnd > new Date(task.date_debut)) {
          onUpdateTask({
            ...task,
            date_fin: newEnd.toISOString().split('T')[0]
          });
        }
      }
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      setDraggedTask(null);
      setResizingTask(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    setDraggedTask(type === 'move' ? task.id : null);
    setResizingTask(type === 'resize' ? task.id : null);
  };

  // Générer les en-têtes des mois
  const monthHeaders = [];
  let currentDate = new Date(minDate);
  while (currentDate < maxDate) {
    const month = currentDate.getMonth();
    const year = currentDate.getFullYear();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const daysInMonth = monthEnd.getDate();
    const daysToShow = Math.min(daysInMonth, Math.ceil((monthEnd - Math.max(currentDate, monthStart)) / (1000 * 60 * 60 * 24)));
    const width = daysToShow * pixelsPerDay;

    monthHeaders.push({
      month: MONTHS[month],
      year,
      width,
      startDate: new Date(currentDate)
    });

    currentDate.setMonth(currentDate.getMonth() + 1);
  }

  return (
    <div className="space-y-4">
      {/* Timeline */}
      <div ref={containerRef} className="overflow-x-auto border border-border rounded-lg bg-background">
        <div style={{ width: totalWidth + 200 }}>
          {/* Month headers */}
          <div className="flex bg-muted/30 border-b border-border sticky top-0 z-10">
            <div className="w-48 flex-shrink-0 border-r border-border" />
            <div className="flex">
              {monthHeaders.map((h, i) => (
                <div
                  key={i}
                  style={{ width: h.width }}
                  className="border-r border-border text-xs font-semibold text-muted-foreground text-center py-2 px-1"
                >
                  {h.month} {h.year}
                </div>
              ))}
            </div>
          </div>

          {/* Tasks */}
          {taches.map((task, idx) => {
            const { left, width } = getTaskPosition(task);
            const isSelected = draggedTask === task.id || resizingTask === task.id;

            return (
              <div key={task.id} className="flex border-b border-border/50 hover:bg-muted/20 transition-colors">
                {/* Task name */}
                <div className="w-48 flex-shrink-0 border-r border-border p-4 text-sm font-semibold text-foreground">
                  {task.titre}
                </div>

                {/* Gantt bar */}
                <div className="relative flex-1 bg-background py-5 px-2">
                  <div
                    style={{
                      left: `${left}px`,
                      width: `${width}px`
                    }}
                    className={`absolute h-12 rounded-lg ${COLORS[task.statut] || COLORS.planifiee} opacity-80 hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing shadow-md group flex items-center`}
                    onMouseDown={(e) => handleMouseDown(e, task, 'move')}
                  >
                    {/* Task drag handle */}
                    <GripHorizontal className="w-4 h-4 text-white/60 ml-2 flex-shrink-0 opacity-0 group-hover:opacity-100" />

                    {/* Task label */}
                    <span className="text-sm font-bold text-white ml-2 truncate flex-1 text-center">
                      {task.titre}
                    </span>

                    {/* Resize handle */}
                    <div
                      className="w-2 h-12 bg-white/40 hover:bg-white/60 cursor-col-resize flex-shrink-0 rounded-r-lg"
                      onMouseDown={(e) => handleMouseDown(e, task, 'resize')}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-4 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-blue-500" />
          <span className="text-muted-foreground">Planifiée</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-orange-500" />
          <span className="text-muted-foreground">En cours</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-500" />
          <span className="text-muted-foreground">Complétée</span>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">💡 Glissez les barres pour ajuster les dates, redimensionnez par la droite pour changer la date de fin</p>
    </div>
  );
}