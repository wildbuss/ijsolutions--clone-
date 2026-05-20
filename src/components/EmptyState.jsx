import { FolderOpen } from 'lucide-react';

export default function EmptyState({ message, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
        <FolderOpen className="w-8 h-8 text-muted-foreground" />
      </div>
      <p className="text-muted-foreground text-sm mb-4">{message}</p>
      {action}
    </div>
  );
}