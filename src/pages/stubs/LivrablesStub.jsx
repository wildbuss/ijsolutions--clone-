import { useOutletContext } from 'react-router-dom';
import { Package } from 'lucide-react';
import EmptyState from '../../components/EmptyState';

export default function LivrablesStub() {
  const { t } = useOutletContext();
  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
          <Package className="w-5 h-5" />
        </div>
        <h1 className="text-xl font-bold text-foreground">{t('livrables.title')}</h1>
      </div>
      <EmptyState message={t('livrables.empty')} />
    </div>
  );
}