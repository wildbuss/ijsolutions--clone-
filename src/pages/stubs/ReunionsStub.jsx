import { useOutletContext } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';
import EmptyState from '../../components/EmptyState';

export default function ReunionsStub() {
  const { t } = useOutletContext();
  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
          <CalendarCheck className="w-5 h-5" />
        </div>
        <h1 className="text-xl font-bold text-foreground">{t('reunions.title')}</h1>
      </div>
      <EmptyState message={t('reunions.empty')} />
    </div>
  );
}