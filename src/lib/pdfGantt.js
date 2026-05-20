import jsPDF from 'jspdf';

export const exportGanttPDF = async (projet, taches) => {
  const doc = new jsPDF('landscape');
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - 2 * margin;

  let yPosition = margin;

  // Titre
  doc.setFontSize(16);
  doc.setFont(undefined, 'bold');
  doc.text(`Diagramme de Gantt - ${projet.display_name || projet.nom}`, margin, yPosition);
  yPosition += 10;

  // Date d'export
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text(`Exporté le ${new Date().toLocaleDateString('fr-CA')} à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`, margin, yPosition);
  yPosition += 8;

  // Déterminer la plage de dates
  if (taches.length === 0) {
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(11);
    doc.text('Aucune tâche', margin, yPosition);
    doc.save(`Gantt_${projet.numero || projet.id}.pdf`);
    return;
  }

  const dates = taches.flatMap(t => [new Date(t.date_debut), new Date(t.date_fin)]);
  const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
  const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));

  minDate.setDate(minDate.getDate() - 3);
  maxDate.setDate(maxDate.getDate() + 3);

  const totalDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24));
  const dayWidth = 2;
  const totalTimelineWidth = totalDays * dayWidth;
  const timelineStartX = 50;

  // Tableau principal
  doc.setTextColor(0, 0, 0);
  yPosition += 5;

  const rowHeight = 8;
  const headerHeight = 12;
  let currentY = yPosition;

  // En-têtes
  doc.setFont(undefined, 'bold');
  doc.setFontSize(9);
  doc.setFillColor(240, 240, 240);
  doc.rect(margin, currentY, timelineStartX - margin - 2, headerHeight, 'F');
  doc.text('Tâche', margin + 2, currentY + 6);

  // En-têtes mois
  let monthX = timelineStartX;
  let currentMonth = new Date(minDate);
  const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

  while (currentMonth < maxDate) {
    const month = currentMonth.getMonth();
    const year = currentMonth.getFullYear();
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const daysInMonth = Math.min(monthEnd.getDate(), Math.ceil((monthEnd - Math.max(currentMonth, monthStart)) / (1000 * 60 * 60 * 24)));
    const monthWidth = daysInMonth * dayWidth;

    doc.setFillColor(250, 250, 250);
    doc.rect(monthX, currentY, monthWidth, headerHeight, 'F');
    doc.setFontSize(8);
    doc.text(`${months[month]} ${year}`, monthX + 2, currentY + 6);

    monthX += monthWidth;
    currentMonth.setMonth(currentMonth.getMonth() + 1);
  }

  doc.setDrawColor(200, 200, 200);
  doc.line(margin, currentY + headerHeight, margin + timelineStartX + totalTimelineWidth, currentY + headerHeight);

  currentY += headerHeight;

  // Tâches
  const colors = {
    planifiee: [100, 150, 200],
    en_cours: [255, 165, 0],
    completee: [100, 200, 100]
  };

  taches.forEach((task, idx) => {
    // Vérifier si la tâche entre dans la page
    if (currentY + rowHeight > pageHeight - margin) {
      doc.addPage('landscape');
      currentY = margin;
    }

    // Titre tâche
    doc.setFont(undefined, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    const taskLabel = task.titre.length > 20 ? task.titre.substring(0, 17) + '...' : task.titre;
    doc.text(taskLabel, margin + 2, currentY + 5);

    // Barre Gantt
    const start = new Date(task.date_debut);
    const end = new Date(task.date_fin);
    const barStart = Math.floor((start - minDate) / (1000 * 60 * 60 * 24)) * dayWidth;
    const barWidth = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) * dayWidth || dayWidth;

    const color = colors[task.statut] || colors.planifiee;
    doc.setFillColor(...color);
    doc.rect(timelineStartX + barStart, currentY + 1, barWidth, rowHeight - 2, 'F');

    // Border
    doc.setDrawColor(100, 100, 100);
    doc.rect(timelineStartX + barStart, currentY + 1, barWidth, rowHeight - 2);

    // Statut sur la barre
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    const statusText = task.statut === 'completee' ? '✓' : task.statut === 'en_cours' ? '→' : '○';
    doc.text(statusText, timelineStartX + barStart + 2, currentY + 5);

    currentY += rowHeight;
  });

  // Légende
  currentY += 3;
  doc.setDrawColor(0, 0, 0);
  doc.setFontSize(8);
  doc.setFont(undefined, 'bold');
  doc.text('Légende:', margin, currentY);
  currentY += 5;

  doc.setFont(undefined, 'normal');
  doc.setFillColor(100, 150, 200);
  doc.rect(margin, currentY - 2, 4, 4, 'F');
  doc.text('Planifiée', margin + 6, currentY + 1);

  currentY += 5;
  doc.setFillColor(255, 165, 0);
  doc.rect(margin, currentY - 2, 4, 4, 'F');
  doc.text('En cours', margin + 6, currentY + 1);

  currentY += 5;
  doc.setFillColor(100, 200, 100);
  doc.rect(margin, currentY - 2, 4, 4, 'F');
  doc.text('Complétée', margin + 6, currentY + 1);

  // Télécharger
  doc.save(`Gantt_${projet.numero || projet.id}.pdf`);
};