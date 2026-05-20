import { getStatutClasses } from '../lib/statusConfig';

export default function StatutBadge({ statut, t }) {
  const { bg, text, dot } = getStatutClasses(statut);
  const label = t ? t(`status.${statut}`) : statut;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${bg} ${text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}