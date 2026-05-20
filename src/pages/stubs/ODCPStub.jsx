import { useOutletContext } from 'react-router-dom';
import { FileSignature } from 'lucide-react';
import EmptyState from '../../components/EmptyState';

export default function ODCPStub() {
  const { t } = useOutletContext();
  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
          <FileSignature className="w-5 h-5" />
        </div>
        <h1 className="text-xl font-bold text-foreground">{t('odcp.title')}</h1>
      </div>
      <EmptyState message={t('odcp.empty')} />
    </div>
  );
}