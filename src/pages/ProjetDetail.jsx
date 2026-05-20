import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import {
  FileSignature, Wrench, CalendarCheck, Package, Settings,
  ArrowRight, Images, LayoutGrid, Truck, ClipboardCheck, Eye, ShieldAlert,
  FileText, TrendingUp, Calendar, ChevronLeft
} from 'lucide-react';
import { notify } from '../lib/useNotifications';

export default function ProjetDetail() {
  const { id } = useParams();
  const [projet, setProjet] = useState(null);
  const [dossierId, setDossierId] = useState(null);
  const [counts, setCounts] = useState({ odcp: 0, bt: 0, reunions: 0, livrables: 0, inspections: 0, observations: 0, incidents: 0, rapports: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!id) return;
      try {
        // Charger projet et dossier finance en parallèle
        const [projets, dossiers] = await Promise.all([
          base44.entities.Projet.list(),
          base44.entities.FinanceDossier.filter({ projet_id: id }).catch(() => [])
        ]);
        
        const projet = projets.find(pj => pj.id === id);
        setProjet(projet || null);

        const foundDossierId = dossiers?.length > 0 ? dossiers[0].id : null;
        setDossierId(foundDossierId);

        // Compter les rapports journaliers
        let rapportsCount = 0;
        if (foundDossierId) {
          const rapports = await base44.entities.DailyReport.filter({ dossier_id: foundDossierId }).catch(() => []);
          rapportsCount = rapports.length;
        }

        // Charger TOUS les comptes en PARALLÈLE (pas de délais artificiels)
        const [odcps, bts, reu, liv, ins, obs, inc] = await Promise.all([
          base44.entities.ODCP.filter({ projet_id: id }).catch(() => []),
          base44.entities.BonTravail.filter({ projet_id: id }).catch(() => []),
          base44.entities.Reunion.filter({ projet_id: id }).catch(() => []),
          base44.entities.Livrable.filter({ projet_id: id }).catch(() => []),
          base44.entities.Inspection.filter({ projet_id: id }).catch(() => []),
          base44.entities.Observation.filter({ projet_id: id }).catch(() => []),
          base44.entities.Incident.filter({ projet_id: id }).catch(() => []),
        ]);

        setCounts({
          odcp: odcps.length,
          bt: bts.length,
          reunions: reu.length,
          livrables: liv.length,
          inspections: ins.length,
          observations: obs.length,
          incidents: inc.length,
          rapports: rapportsCount
        });
      } catch (err) {
        console.error('[ProjetDetail] Load error:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) return (
    <div className="p-8 flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );

  if (!projet) return (
    <div className="p-8 text-center text-muted-foreground">Projet introuvable.</div>
  );

  const sections = [
    {
      title: 'Modules',
      modules: [
        { key: 'rapports',   label: 'Rapport journalier',      href: dossierId ? `/finance/${dossierId}?tab=rapports` : `/finance`, icon: FileText,   color: 'bg-emerald-100 text-emerald-700', desc: 'Rapports de chantier quotidiens', count: counts.rapports },
        { key: 'kanban',     label: 'Tableau de bord Tâches',  href: `/projets/${id}/kanban`,       icon: LayoutGrid, color: 'bg-indigo-100 text-indigo-700', desc: 'Gestion des tâches en Kanban' },
        { key: 'logistique', label: 'Logistique du chantier',  href: `/projets/${id}/logistique`,  icon: Truck,      color: 'bg-yellow-100 text-yellow-700', desc: 'Suivi des livraisons de matériaux' },
        { key: 'stock',      label: 'Stock chantier',          href: `/projets/${id}/stock`,       icon: Package,    color: 'bg-blue-100 text-blue-700',     desc: 'Matériaux, équipements, entrées/sorties' },
        { key: 'photos',     label: 'Galerie photos',          href: `/projets/${id}/photos`,      icon: Images,     color: 'bg-pink-100 text-pink-700',     desc: 'Photos du chantier avec annotations' },
        { key: 'calendrier', label: 'Calendrier',              href: `/projets/${id}/calendrier`,  icon: Calendar,   color: 'bg-cyan-100 text-cyan-700',     desc: 'Calendrier du projet' },
        { key: 'analytics',  label: 'Projet analytics',        href: `/projets/${id}/analytics`,   icon: TrendingUp, color: 'bg-lime-100 text-lime-700',     desc: 'Graphiques et analyses' },
        { key: 'parametres', label: 'Paramètres du projet',    href: `/projets/${id}/parametres`,  icon: Settings,   color: 'bg-gray-100 text-gray-700',     desc: 'Configuration et locales du projet' },
      ],
    },
    {
      title: 'Gestion de projet — ODCP, BT, Réunion, Livrable',
      modules: [
        { key: 'odcp',      label: 'Ordre de changement potentiel', href: `/projets/${id}/odcp`,        icon: FileSignature,  color: 'bg-amber-100 text-amber-700',   desc: 'Ordres de changement de prix', count: counts.odcp },
        { key: 'bt',        label: 'Billet de temps et matériaux',  href: `/projets/${id}/bt`,          icon: Wrench,         color: 'bg-orange-100 text-orange-700', desc: "Main-d'œuvre, équipement, matériaux", count: counts.bt },
        { key: 'reunions',  label: 'Réunions',                      href: `/projets/${id}/reunions`,    icon: CalendarCheck,  color: 'bg-purple-100 text-purple-700', desc: 'Réunions de chantier, SST', count: counts.reunions },
        { key: 'livrables', label: 'Livrables',                     href: `/projets/${id}/livrables`,   icon: Package,        color: 'bg-teal-100 text-teal-700',     desc: 'Documents, plans, rapports', count: counts.livrables },
      ],
    },
    {
      title: 'SSTE',
      modules: [
        { key: 'inspections',  label: 'Inspections',  href: `/projets/${id}/inspections`,  icon: ClipboardCheck, color: 'bg-cyan-100 text-cyan-700',   desc: 'Contrôle qualité, conformité', count: counts.inspections },
        { key: 'observations', label: 'Observations', href: `/projets/${id}/observations`, icon: Eye,            color: 'bg-green-100 text-green-700', desc: 'Observations SSTE', count: counts.observations },
        { key: 'incidents',    label: 'Incidents',    href: `/projets/${id}/incidents`,    icon: ShieldAlert,    color: 'bg-red-100 text-red-700',     desc: 'Accidents, quasi-accidents', count: counts.incidents },
      ],
    },
  ];

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-5">
      {/* Back */}
      <Link to={dossierId ? `/finance/${dossierId}` : '/finance'} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ChevronLeft className="w-4 h-4" /> Tableau de bord projet
      </Link>

      {/* Header */}
      <div className="bg-card rounded-xl border border-border p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {projet.numero && (
                <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">{projet.numero}</span>
              )}
              <h1 className="text-base font-bold text-foreground">
                {projet.nom || projet.display_name || projet.name || 'Projet sans nom'}
              </h1>
              <span className={'text-xs font-medium px-2 py-0.5 rounded-full ' + (projet.statut === 'actif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500')}>
                {projet.statut || 'actif'}
              </span>
            </div>
            {projet.display_name && <p className="text-xs text-muted-foreground font-mono mt-0.5">{projet.display_name}</p>}
          </div>
        </div>
      </div>

      {/* Sections */}
      <div className="space-y-6">
        {sections.map(section => (
          <div key={section.title}>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">{section.title}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {section.modules.map(({ key, label, href, icon: Icon, color, desc, count }) => (
                <Link key={key} to={href}
                  className="group bg-card rounded-xl border border-border p-4 hover:shadow-md transition-all hover:-translate-y-0.5 flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center flex-shrink-0`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{label}</p>
                    <p className="text-xs text-muted-foreground truncate">{desc}</p>
                    {count != null && (
                      <p className="text-xs font-medium text-primary mt-0.5">{count} enreg.</p>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}