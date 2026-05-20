import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, FolderKanban, ShieldCheck, Settings } from 'lucide-react';

const TABS = [
  { label: 'Accueil',   href: '/',         icon: LayoutDashboard },
  { label: 'Projets',   href: '/projets',  icon: FolderKanban },
  { label: 'SSTE',      href: '/sste',     icon: ShieldCheck },
  { label: 'Paramètres',href: '/settings', icon: Settings },
];

export default function MobileBottomBar() {
  const location = useLocation();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card border-t border-border flex items-center"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {TABS.map(tab => {
        const Icon = tab.icon;
        const isActive = tab.href === '/'
          ? location.pathname === '/'
          : location.pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            to={tab.href}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2 min-h-[56px] text-[10px] font-medium transition-colors
              ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
          >
            <Icon className={`w-5 h-5 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}