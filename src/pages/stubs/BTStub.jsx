import { useOutletContext } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import EmptyState from '../../components/EmptyState';

export default function BTStub() {
  const { t } = useOutletContext();
  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
          <Wrench className="w-5 h-5" />
        </div>
        <h1 className="text-xl font-bold text-foreground">{t('bt.title')}</h1>
      </div>
      <EmptyState message={t('bt.empty')} />
    </div>
  );
}