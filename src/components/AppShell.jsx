import { useState, useEffect, useRef } from 'react';
import LivrableNotificationBell from './livrables/LivrableNotificationBell';
import { stripHtml } from '@/lib/utils';
import { Link, useLocation, Outlet } from 'react-router-dom';
import {
  LayoutDashboard, FolderKanban, FileSignature, Wrench, CalendarCheck,
  Package, Settings, ChevronDown, ChevronRight, Globe,
  Menu, X, LogOut, CheckSquare, BarChart3, Boxes, ChevronLeft,
  ClipboardCheck, Eye, AlertTriangle, Calendar, ShieldCheck, Users, UsersRound, Flame, FolderOpen,
  AlertCircle, FileText, Users as UsersIcon, FileCheck, Download, Search, ArrowLeft, Sheet, Plus, Trash2, Mail, Send, Loader2, TrendingUp
} from 'lucide-react';
import { PdfActionBar } from './pdf/PdfActionBar';
import { CardIconBar } from './pdf/CardIconBar';
import { InAppPdfViewer } from './pdf/InAppPdfViewer';
import { handleDownloadPdf } from '../utils/iconActions';
import { exportObservationPDF } from '../lib/pdf/pdfObservation';
import { exportIncidentPDF } from '../lib/pdf/pdfIncident';
import { exportInspectionPDF } from '../lib/pdf/pdfInspection';
import { exportReunionPDF } from '../lib/pdf/pdfReunion';
import { exportBTPDF } from '../lib/pdf/pdfBT';
import { exportODCPPDF } from '../lib/pdf/pdfODCP';
import { exportLivrablePDF } from '../lib/pdf/pdfLivrable';
import { savePDFToDatabase } from '../lib/pdfUtils';
import { openDocumentPdf } from '../lib/pdfViewHelper';
import { useLanguage } from '../lib/useLanguage';
import { base44 } from '@/api/base44Client';
import { notify } from '../lib/useNotifications';
import NotificationCenter from './NotificationCenter';
import MobileBottomBar from './MobileBottomBar';
import ThemeControls from './ThemeControls';
// DocumentPreview supprimé — remplacé par InAppPdfViewer
import ObservationCard from './observations/ObservationCard';
import IncidentCard from './incidents/IncidentCard';
import RichTextArea from './shared/RichTextArea';
import SharedEmailModal from './shared/SharedEmailModal';
import PDFQuickView from './PDFQuickView';
import UserSelector from './shared/UserSelector';

const navConfig = (t) => [
  {
    key: 'dashboard',
    label: t('nav.dashboard'),
    href: '/',
    icon: LayoutDashboard,
  },
  {
    key: 'finance',
    label: 'Tableau de bord Projet',
    icon: BarChart3,
    href: '/finance',
  },
  {
    key: 'sste',
    label: 'Tableau de bord SSTE',
    icon: ShieldCheck,
    href: '/sste',
  },
  {
    key: 'finance-analytics',
    label: 'Analytics Finance',
    icon: TrendingUp,
    href: '/finance-analytics',
  },

  {
    key: 'formulaires',
    label: 'Formulaires',
    icon: FileText,
    children: [
      { key: 'gp-header',    label: 'Gestion de projet',             href: null,            icon: null, isHeader: true },
      { key: 'odcp',         label: 'Ordre de changement potentiel', href: '/odcp',         icon: FileSignature },
      { key: 'bt',           label: 'Billet de temps et matériaux',  href: '/bt',           icon: Wrench },
      { key: 'reunions',     label: t('nav.reunions'),               href: '/reunions',     icon: CalendarCheck },
      { key: 'livrables',    label: t('nav.livrables'),              href: '/livrables',    icon: Package },
      { key: 'finance-header', label: 'Finance',                     href: null,            icon: null, isHeader: true },
      { key: 'rapport-journalier', label: 'Rapport journalier',      href: '/finance/rapport/new',      icon: FileText },
      { key: 'main-oeuvre',  label: 'Main d\'oeuvre',                href: '/finance/main-oeuvre/new',      icon: Users },
      { key: 'sste-header',  label: 'SSTE',                         href: null,            icon: null, isHeader: true },
      { key: 'inspections',  label: 'Inspections',                   href: '/inspections',  icon: ClipboardCheck },
      { key: 'observations', label: 'Observations',                  href: '/observations', icon: Eye },
      { key: 'incidents',    label: 'Incidents',                     href: '/incidents',    icon: AlertTriangle },
    ],
  },

  {
    key: 'parametres',
    label: 'Paramètres',
    icon: Settings,
    children: [
      { key: 'settings',     label: 'Paramètres',       href: '/settings',         icon: null },
      { key: 'admin-sep',    label: 'Administration',   href: null,                icon: null, isHeader: true },
      { key: 'admin',        label: 'Administration',   href: '/admin',            icon: null },
      { key: 'roles-users',  label: 'Rôles & Utilisateurs', href: '/admin/roles-users', icon: null },
      { key: 'admin-users',  label: 'Utilisateurs',     href: '/admin/users',      icon: null },
      { key: 'admin-groups', label: 'Groupes Azure AD', href: '/admin/groups',     icon: null },
    ],
  },
];

function ProjetDashboardLink({ location, collapsed }) {
  return null;
}

function NavItem({ item, location, collapsed, onDocClick }) {
  const isActive = item.href
    ? (item.href === '/' ? location.pathname === '/' : location.pathname.startsWith(item.href))
    : false;
  const isGroupActive = item.children?.some(c => location.pathname.startsWith(c.href));
  const navKey = `nav_open_${item.key}`;
  const [open, setOpen] = useState(() => {
    if (!item.children) return false;
    if (isGroupActive) return true;
    try { const s = localStorage.getItem(navKey); return s === null ? (isGroupActive ?? false) : s === 'true'; } catch { return isGroupActive ?? false; }
  });

  const toggleOpen = () => {
    const next = !open;
    try { localStorage.setItem(navKey, String(next)); } catch {}
    setOpen(next);
  };

  useEffect(() => {
    if (isGroupActive) setOpen(true);
  }, [location.pathname]);

  // Documents dropdown
  if (item.isDropdown) {
    return (
      <button
        onClick={() => onDocClick()}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
          ${open ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}
      >
        {item.icon && <item.icon className="w-4 h-4 flex-shrink-0 opacity-80" />}
        {!collapsed && (
          <>
            <span className="flex-1 text-left">{item.label}</span>
            <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`} />
          </>
        )}
      </button>
    );
  }

  if (item.children) {
    return (
      <div className="space-y-0.5">
        <button
          onClick={toggleOpen}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
            ${isGroupActive
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            }`}
        >
          {item.icon && <item.icon className="w-4 h-4 flex-shrink-0 opacity-80" />}
          {!collapsed && (
            <>
              <span className="flex-1 text-left">{item.label}</span>
              <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`} />
            </>
          )}
        </button>
        {open && !collapsed && (
          <div className="ml-4 pl-3 border-l border-sidebar-border space-y-0.5">
            {item.children.map(child => {
              if (child.isHeader) {
                return (
                  <div key={child.key} className="px-3 pt-2 pb-0.5">
                    <p className="text-[10px] font-semibold text-sidebar-foreground/30 uppercase tracking-widest">{child.label}</p>
                  </div>
                );
              }
              const childActive = child.href && location.pathname.startsWith(child.href);
              return (
                <Link
                  key={child.key}
                  to={child.href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-150
                    ${childActive
                      ? 'bg-primary text-primary-foreground font-semibold shadow-orange'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                    }`}
                >
                  {child.icon && <child.icon className="w-3.5 h-3.5 flex-shrink-0" />}
                  <span>{child.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      to={item.href}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
        ${isActive
          ? 'bg-primary text-primary-foreground shadow-orange font-semibold'
          : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
        }`}
    >
      {item.icon && <item.icon className={`w-4 h-4 flex-shrink-0 ${isActive ? '' : 'opacity-80'}`} />}
      {!collapsed && <span>{item.label}</span>}
    </Link>
  );
}

function MiniClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString('fr-CA', { timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const date = now.toLocaleDateString('fr-CA', { timeZone: 'America/Toronto', weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <div className="space-y-0.5">
      <p className="text-[10px] text-sidebar-foreground/40 font-semibold uppercase tracking-wide">{date}</p>
      <p className="text-sm text-sidebar-foreground/70 font-mono tabular-nums">{time}</p>
    </div>
  );
}

const DOC_CATEGORIES = [
  { id: 'odcp',         label: 'Ordre de changement potentiel', icon: FileCheck,    entity: 'ODCP',        color: 'bg-amber-100 text-amber-700' },
  { id: 'bts',          label: 'Billet de temps et matériaux',  icon: Wrench,       entity: 'BonTravail',  color: 'bg-orange-100 text-orange-700' },
  { id: 'reunions',     label: 'Réunions',                      icon: UsersIcon,    entity: 'Reunion',     color: 'bg-purple-100 text-purple-700' },
  { id: 'livrables',    label: 'Livrables',                     icon: FileText,     entity: 'Livrable',    color: 'bg-blue-100 text-blue-700' },
  { id: 'inspections',  label: 'Inspections',                   icon: ClipboardCheck,entity:'Inspection',  color: 'bg-indigo-100 text-indigo-700' },
  { id: 'observations', label: 'Observations',                  icon: AlertCircle,  entity: 'Observation', color: 'bg-teal-100 text-teal-700' },
  { id: 'incidents',    label: 'Incidents',                     icon: AlertTriangle,entity: 'Incident',    color: 'bg-red-100 text-red-700' },
  { id: 'rapports_journaliers', label: 'Rapports journaliers (Finance)', icon: TrendingUp, entity: 'DailyReport', color: 'bg-emerald-50 text-emerald-700' },
];

// Statut badge colors per module
const STATUT_COLORS = {
  // Incident
  'ouvert':      'bg-blue-100 text-blue-700',
  'en_enquête':  'bg-amber-100 text-amber-700',
  // Observation
  'initie':      'bg-blue-100 text-blue-700',
  'ferme':       'bg-gray-100 text-gray-500',
  // Inspection
  'planifiée':   'bg-blue-100 text-blue-700',
  'en_cours':    'bg-amber-100 text-amber-700',
  'complétée':   'bg-green-100 text-green-700',
  // BT / ODCP / Livrable
  'brouillon':   'bg-gray-100 text-gray-500',
  'soumis':      'bg-blue-100 text-blue-700',
  'approuve':    'bg-green-100 text-green-700',
  'approuvé':    'bg-green-100 text-green-700',
  'ebauche':     'bg-gray-100 text-gray-500',
  'refus':       'bg-red-100 text-red-700',
  'annule':      'bg-gray-100 text-gray-500',
  'annulée':     'bg-gray-100 text-gray-500',
  'clos':        'bg-green-100 text-green-700',
  'archivé':     'bg-gray-100 text-gray-500',
};

const GRAVITE_COLORS = {
  'mineur':   'bg-green-100 text-green-700',
  'modéré':   'bg-amber-100 text-amber-700',
  'grave':    'bg-orange-100 text-orange-700',
  'critique': 'bg-red-100 text-red-700',
};

function DocCard({ doc, category, onView, onGenerate, generatingId, onEmail, onRefresh }) {
  const Icon = category.icon;
  const statut = doc.fullRecord?.statut || doc.statut || '';
  const gravite = doc.fullRecord?.gravite;
  const type = doc.fullRecord?.type_incident || doc.fullRecord?.type_observation || doc.fullRecord?.type_inspection || '';
  const lieu = doc.fullRecord?.lieu || '';
  const hasPdf = !!doc.pdf_url;

  const statutLabel = {
    ouvert: 'Ouvert', en_enquête: 'En enquête', clos: 'Clos', archivé: 'Archivé',
    initie: 'Initié', ferme: 'Fermé',
    planifiée: 'Planifiée', en_cours: 'En cours', complétée: 'Complétée', annulée: 'Annulée',
    brouillon: 'Brouillon', soumis: 'Soumis', approuve: 'Approuvé', ebauche: 'Ébauche',
  }[statut] || statut;

  const graviteLabel = { mineur: 'Mineur', modéré: 'Modéré', grave: 'Grave', critique: 'Critique' }[gravite] || gravite;

  return (
    <div className="rounded-xl border border-border bg-card hover:shadow-md transition-shadow overflow-hidden">
      {/* Card body */}
      <div className="p-3">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${category.color}`}>
              <Icon className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground leading-tight truncate">{stripHtml(doc.titre)}</p>
              {doc.numero && doc.numero !== '—' && (
                <p className="text-[11px] text-muted-foreground">{doc.numero}</p>
              )}
            </div>
          </div>
          {statut && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium whitespace-nowrap flex-shrink-0 ${STATUT_COLORS[statut] || 'bg-gray-100 text-gray-500'}`}>
              {statutLabel}
            </span>
          )}
        </div>

        {/* Badges */}
        {(gravite || type) && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {gravite && (
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${GRAVITE_COLORS[gravite] || 'bg-gray-100 text-gray-500'}`}>
                {graviteLabel}
              </span>
            )}
            {type && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-medium">{type}</span>
            )}
          </div>
        )}

        {/* Meta */}
        {lieu && <p className="text-[11px] text-muted-foreground truncate">{lieu}</p>}
        {doc.projet_nom && doc.projet_nom !== '—' && (
          <p className="text-[11px] text-muted-foreground truncate">{doc.projet_nom}</p>
        )}
      </div>

      {/* Footer actions */}
      <div className="px-3 py-2 bg-muted/30 border-t border-border flex items-center justify-between gap-1">
        <span className="text-[10px] text-muted-foreground flex-shrink-0">
          {doc.updated_date
            ? new Date(doc.updated_date).toLocaleDateString('fr-CA', { day: '2-digit', month: 'short' })
            : doc.created_date
            ? new Date(doc.created_date).toLocaleDateString('fr-CA', { day: '2-digit', month: 'short' })
            : ''}
        </span>
        <div className="flex items-center gap-0.5">
          {!hasPdf && (
            generatingId === doc.id ? (
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground mr-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Génération…
              </span>
            ) : (
              <button
                onClick={() => onGenerate(doc, category)}
                title="Générer le PDF"
                className="flex items-center gap-1 px-2 py-1 text-[10px] rounded-lg border border-dashed border-border hover:border-primary text-muted-foreground hover:text-primary transition-colors mr-1"
              >
                <FileText className="w-3 h-3" /> Générer PDF
              </button>
            )
          )}
          <CardIconBar
            item={doc.fullRecord || doc}
            onView={(i) => onView(i)}
            onEmail={onEmail ? (i) => onEmail(i, category.label) : undefined}
            onExportPDF={!hasPdf ? (i) => onGenerate(doc, category) : undefined}
            entityName={category.entity}
            onRefresh={onRefresh}
            size={14}
          />
        </div>
      </div>
    </div>
  );
}

const ENTITY_MAP = {
  Livrable: () => base44.entities.Livrable,
  Observation: () => base44.entities.Observation,
  Incident: () => base44.entities.Incident,
  Inspection: () => base44.entities.Inspection,
  Reunion: () => base44.entities.Reunion,
  BonTravail: () => base44.entities.BonTravail,
  ODCP: () => base44.entities.ODCP,
  DailyReport: () => base44.entities.DailyReport,
};

function NavItemDocuments({ item, collapsed, openPDFPreview, handleEmailFromPanel }) {
  const [open, setOpen] = useState(false);
  const [activeDocCategory, setActiveDocCategory] = useState(null);
  const [categoryDocs, setCategoryDocs] = useState([]);
  const [docSearch, setDocSearch] = useState('');
  const [docCounts, setDocCounts] = useState({});
  const [previewDoc, setPreviewDoc] = useState(null);
  const [pdfViewer, setPdfViewer] = useState(null); // { url, item }
  const [generatingId, setGeneratingId] = useState(null);
  const [loadingDocs, setLoadingDocs] = useState(false);

  const openInViewer = async (item) => {
    const entityName = item?.entity || activeDocCategory?.entity || '';
    const itemId = item?.id || item?.fullRecord?.id;
    const currentUrl = item?.pdf_url || item?.pdfUrl || item?.pdf
      || item?.fullRecord?.pdf_url || null;
    if (entityName && itemId) {
      await openDocumentPdf(
        entityName, itemId, currentUrl,
        ({ url, item: full }) => setPdfViewer({ url, item: full || item }),
        item?.fullRecord || item
      );
    } else if (currentUrl) {
      setPdfViewer({ url: currentUrl, item });
    }
  };

  const getEntity = (entityName) => ENTITY_MAP[entityName]?.();

  useEffect(() => {
    const loadCounts = async () => {
      const counts = {};
      const delay = (ms) => new Promise(r => setTimeout(r, ms));
      
      for (let i = 0; i < DOC_CATEGORIES.length; i++) {
        const cat = DOC_CATEGORIES[i];
        const Entity = getEntity(cat.entity);
        if (!Entity) continue;
        try {
          const records = await Entity.list('-created_date', 500);
          counts[cat.id] = records.length;
        } catch (e) {
          counts[cat.id] = 0;
        }
        // Délai entre chaque requête pour éviter le rate limit
        if (i < DOC_CATEGORIES.length - 1) await delay(200);
      }
      setDocCounts(counts);
    };
    loadCounts();
  }, []);

  const generatePDF = async (doc, category) => {
    if (generatingId === doc.id) return;
    setGeneratingId(doc.id);
    try {
      const record = doc.fullRecord || doc;
      const entityName = category.entity;
      const Entity = getEntity(entityName);
      const slug = record.numero || record.id?.slice(0, 8) || 'export';
      const folder = entityName.toLowerCase();
      const filename = `${entityName}-${slug}.pdf`;

      let pdfDoc = null;
      if (entityName === 'Observation') pdfDoc = await exportObservationPDF(record);
      else if (entityName === 'Incident') pdfDoc = await exportIncidentPDF(record);
      else if (entityName === 'Inspection') pdfDoc = await exportInspectionPDF(record);
      else if (entityName === 'Reunion') pdfDoc = await exportReunionPDF(record);
      else if (entityName === 'BonTravail') pdfDoc = await exportBTPDF(record);
      else if (entityName === 'ODCP') pdfDoc = await exportODCPPDF(record);
      else if (entityName === 'Livrable') pdfDoc = await exportLivrablePDF(record);

      if (pdfDoc) {
        await savePDFToDatabase(pdfDoc, filename, Entity, record.id, folder, { noDownload: true });
        notify('PDF généré et sauvegardé !', 'success');
        loadCategoryDocs(category);
      }
    } catch (e) {
      console.error('Erreur génération PDF:', e);
      notify('Erreur lors de la génération PDF', 'error');
    } finally {
      setGeneratingId(null);
    }
  };

  const normalizePdfUrl = (r) => {
    // Check all possible field names the API might return
    return r.pdf_url || r.pdfUrl || r.pdf || r.document_url || r.documentUrl || null;
  };

  const loadCategoryDocs = async (category) => {
    setActiveDocCategory(category);
    setDocSearch('');
    setCategoryDocs([]);
    setLoadingDocs(true);
    const Entity = getEntity(category.entity);
    if (!Entity) return;
    try {
      const records = await Entity.list('-updated_date', 500);
      const docs = records.map(r => ({
        id: r.id,
        entity: category.entity,
        module: category.label,
        numero: r.numero || '—',
        titre: r.titre || r.title || r.numero || 'Sans titre',
        statut: r.statut || r.status || '',
        projet_nom: r.projet_nom || r.projet_id || '—',
        pdf_url: normalizePdfUrl(r),        
        updated_date: r.updated_date,
        created_date: r.created_date,
        is_locked: r.is_locked || false,
        fullRecord: r,
      }));
      // Trier : ceux avec PDF d'abord (par date), puis ceux sans PDF
      docs.sort((a, b) => {
        if (a.pdf_url && !b.pdf_url) return -1;
        if (!a.pdf_url && b.pdf_url) return 1;
        return new Date(b.updated_date || b.created_date) - new Date(a.updated_date || a.created_date);
      });
      setCategoryDocs(docs);
    } catch (e) {
      console.error('Erreur chargement docs:', e);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setPreviewDoc(null);
        if (activeDocCategory) setActiveDocCategory(null);
        else setOpen(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [activeDocCategory]);

  return (
    <>
      <button
        onClick={() => setOpen(o => !o)}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150
          ${open ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}
      >
        {item.icon && <item.icon className="w-4 h-4 flex-shrink-0 opacity-80" />}
        {!collapsed && (
          <>
            <span className="flex-1 text-left">{item.label}</span>
            <ChevronDown className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${open ? 'rotate-0' : '-rotate-90'}`} />
          </>
        )}
      </button>

      {open && !collapsed && (
        <div className="ml-4 pl-3 border-l border-sidebar-border space-y-0.5">
          {DOC_CATEGORIES.map(cat => {
            const Icon = cat.icon;
            const count = docCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  loadCategoryDocs(cat);
                  setOpen(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all duration-150"
              >
                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="flex-1 text-left">{cat.label}</span>
                {count > 0 && (
                  <span className="text-xs bg-sidebar-accent text-sidebar-foreground/60 rounded-full px-2 py-0.5">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Floating Category Panel */}
      {activeDocCategory && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20" onClick={() => { setActiveDocCategory(null); setPreviewDoc(null); }} />
          <div className="fixed top-0 right-0 bottom-0 w-full sm:w-96 bg-card z-50 flex flex-col shadow-2xl border-l border-border overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-border flex-shrink-0">
              <button onClick={() => setActiveDocCategory(null)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="w-4 h-4" /> Retour
              </button>
              <div className="text-center">
                <h3 className="font-semibold text-foreground text-sm">{activeDocCategory.label}</h3>
                {!loadingDocs && (
                  <p className="text-[10px] text-muted-foreground">
                    {categoryDocs.filter(d => d.pdf_url).length} PDF · {categoryDocs.length} total
                  </p>
                )}
              </div>
              <button onClick={() => setActiveDocCategory(null)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-3 border-b border-border flex-shrink-0">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input value={docSearch} onChange={e => setDocSearch(e.target.value)} placeholder="Rechercher…" className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {loadingDocs ? (
                <div className="flex items-center justify-center py-10 gap-2 text-muted-foreground text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" /> Chargement…
                </div>
              ) : (() => {
                const q = docSearch.toLowerCase();
                const filtered = categoryDocs.filter(d =>
                  d.titre.toLowerCase().includes(q) ||
                  d.numero.toLowerCase().includes(q) ||
                  (d.projet_nom || '').toLowerCase().includes(q)
                );
                if (filtered.length === 0) {
                  return <div className="text-center py-8 text-muted-foreground text-sm">Aucun document</div>;
                }
                return filtered.map(doc => (
                  <DocCard
                    key={doc.id}
                    doc={doc}
                    category={activeDocCategory}
                    onGenerate={generatePDF}
                    generatingId={generatingId}
                    onEmail={handleEmailFromPanel}
                    onView={openInViewer}
                    onRefresh={() => loadCategoryDocs(activeDocCategory)}
                  />
                ));
              })()}
            </div>
          </div>
        </>
      )}

      {/* Preview Modal */}
      {/* DocumentPreview obsolète supprimé — viewer géré via InAppPdfViewer dans chaque page */}

      {/* In-app PDF Viewer */}
      {pdfViewer && (
        <InAppPdfViewer
          url={pdfViewer.url}
          item={pdfViewer.item}
          onClose={() => setPdfViewer(null)}
        />
      )}
    </>
  );
}

export default function AppShell({ user }) {
  const location = useLocation();
  const { lang, toggleLang, t } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pdfBlob, setPdfBlob] = useState(null);
  const [pdfFilename, setPdfFilename] = useState('');
  const [emailModal, setEmailModal] = useState({ open: false, record: null, module: '' });
  const [emailToEmails, setEmailToEmails] = useState([]);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [extraFiles, setExtraFiles] = useState([]);
  const [sendingEmail, setSendingEmail] = useState(false);
  const extraFileRef = useRef(null);
  const getMainPdfUrl = (record) => {
  return record?.pdf_url || record?.pdfUrl || record?.pdf || record?.document_url || record?.documentUrl || null;
};

  const openEmailModal = (record, moduleName) => {
    setEmailModal({ open: true, record, module: moduleName });
    setEmailSubject([record.numero, record.titre].filter(Boolean).join(' — '));
    setEmailBody(
      `Bonjour,\n\nVeuillez trouver ci-joint le document ${record.numero || ''} — ${record.titre || ''}.\n\nProjet : ${record.projet_nom || '—'}\n\nCordialement`
    );
    setEmailToEmails([]);
    setExtraFiles([]);
  };

  const handleEmailFromPanel = (record, moduleName) => {
    openEmailModal(record, moduleName);
  };

  const openPDFPreview = (blob, filename) => {
    setPdfBlob(blob);
    setPdfFilename(filename);
  };
     const handleSendEmail = async () => {
  if (emailToEmails.length === 0) return;
  setSendingEmail(true);

  try {
    const record = emailModal.record;
    const toAddresses = emailToEmails;

    // Construire HTML du corps
    const htmlBody = emailBody.replace(/\n/g, '<br/>');

    // Préparer les pièces jointes
    const attachments = [];


  // PDF principal
const mainPdfUrl = getMainPdfUrl(record);
if (mainPdfUrl) {
  attachments.push({
    filename: `${[record.numero, record.titre].filter(Boolean).join(' — ') || 'document'}.pdf`,
    url: mainPdfUrl,
  });
}
    // Fichiers additionnels
    extraFiles.forEach(file => {
      if (file.content) {
        const base64 = String(file.content).split(',')[1];
        attachments.push({
          filename: file.filename,
          content: base64,
          encoding: 'base64',
        });
      }
    });

    // Envoyer à chaque destinataire
    for (const to of toAddresses) {
      await base44.integrations.Core.SendEmail({
        to,
        subject: emailSubject,
        body: htmlBody,
        attachments: attachments.length ? attachments : undefined,
      });
    }

    // Logger l'envoi dans notes
  const getEntity = (moduleName) => {
  const entities = {
    Observation: base44.entities.Observation,
    Incident: base44.entities.Incident,
    Inspection: base44.entities.Inspection,
    Livrable: base44.entities.Livrable,
    Réunion: base44.entities.Reunion,
    Reunion: base44.entities.Reunion,
    BT: base44.entities.BonTravail,
    'Billet de temps et matériaux': base44.entities.BonTravail,
    ODCP: base44.entities.ODCP,
    'Ordre de changement potentiel': base44.entities.ODCP,
  };
  return entities[moduleName];
};
    const Entity = getEntity(emailModal.module);
    if (Entity && record?.id) {
      const existing = record.notes || '';
      await Entity.update(record.id, {
        notes: existing + `\n[Email envoyé le ${new Date().toLocaleDateString('fr-FR')} à ${toAddresses.join(', ')}]`,
      });
    }

    notify('Email envoyé avec succès ✓', 'success');
    setEmailModal({ open: false, record: null, module: '' });
    setEmailToEmails([]);
    setExtraFiles([]);
  } catch (e) {
    console.error('Erreur envoi email:', e);
    notify('Erreur lors de l\'envoi', 'error');
  } finally {
    setSendingEmail(false);
  }
};
  const nav = navConfig(t);

  const SidebarContent = ({ collapsed = false }) => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={`flex items-center gap-2.5 px-4 py-4 border-b border-sidebar-border ${collapsed ? 'justify-center' : ''}`}>
        <img src="https://media.base44.com/images/public/69e5e12dfa74f3c6b8c1ecc2/dc7652360_2L-INTERLAG.png" alt="Interlag" className="h-12 w-auto max-w-[120px] object-contain flex-shrink-0" />
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-black text-sidebar-foreground text-base leading-tight tracking-widest uppercase">INTERLAG</div>
            <div className="text-[10px] text-sidebar-foreground/50 tracking-widest uppercase">Construction</div>
          </div>
        )}
      </div>

      {/* Nav label */}
      {!collapsed && (
        <div className="px-4 pt-4 pb-1">
          <p className="text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-widest">Navigation</p>
        </div>
      )}


{/* Navigation */}
<nav className="flex-1 px-2 py-2 space-y-0.5 overflow-y-auto min-h-0">
  {nav.map(item => {
    if (item.isDropdown) {
      return (
        <NavItemDocuments
          key={item.key}
          item={item}
          collapsed={collapsed}
          openPDFPreview={openPDFPreview}
          handleEmailFromPanel={handleEmailFromPanel}
        />
      );
    }

    return (
      <NavItem
        key={item.key}
        item={item}
        location={location}
        collapsed={collapsed}
      />
    );
  })}
</nav>

{/* User + Language */}
<div className="px-2 pt-3 pb-1 border-t border-sidebar-border space-y-0.5">
  {/* CLOCHE BLEUE - NOUVEAU */}
  <div className="px-2 pb-2">
    <LivrableNotificationBell />
  </div>

  {!collapsed && user && (
    <div className="flex items-center gap-3 px-3 py-2.5 mb-1">
      <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0 text-white font-bold text-sm">
        {(user.full_name || user.email || '?')[0].toUpperCase()}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-sidebar-foreground truncate">
          {user.full_name}
        </p>
        <p className="text-xs text-sidebar-foreground/50 truncate">
          {user.email}
        </p>
      </div>
    </div>
  )}

  <button
    onClick={toggleLang}
    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
  >
    <Globe className="w-4 h-4 opacity-70" />
    {!collapsed && <span>{lang === 'fr' ? 'English' : 'Français'}</span>}
  </button>
</div>

{!collapsed && <ThemeControls />}

{/* Clock */}
{!collapsed && (
  <div className="px-4 py-3 border-t border-sidebar-border">
    <MiniClock />
  </div>
)}

      {/* Déconnexion */}
      <div className="px-2 pb-3 border-t border-sidebar-border">
        <button
          onClick={() => base44.auth.logout()}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-red-400/80 hover:bg-red-500/10 hover:text-red-400 transition-colors mt-1"
        >
          <LogOut className="w-4 h-4" />
          {!collapsed && <span>Déconnexion</span>}
        </button>
      </div>
    </div>
  );
  return (
    <div className="flex h-screen bg-background overflow-hidden font-inter">
      {/* Desktop sidebar */}
      <aside
        className={`relative hidden md:flex flex-col flex-shrink-0 bg-sidebar transition-all duration-300 ease-in-out
          ${sidebarCollapsed ? 'w-[68px]' : 'w-[240px]'}`}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
        {/* Collapse toggle */}
        <button
          onClick={() => setSidebarCollapsed(c => !c)}
          className="absolute -right-3 top-20 w-6 h-6 bg-sidebar border border-sidebar-border rounded-full flex items-center justify-center text-sidebar-foreground/60 hover:text-sidebar-accent-foreground hover:bg-primary transition-all duration-150 z-10 shadow-md"
          aria-label="Réduire la sidebar"
        >
          <ChevronLeft className={`w-3 h-3 transition-transform duration-300 ${sidebarCollapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>

      {/* Mobile overlay sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-sidebar flex flex-col shadow-2xl">
            <div className="flex items-center justify-end px-4 py-3 border-b border-sidebar-border">
              <button onClick={() => setSidebarOpen(false)} className="text-sidebar-foreground/60 hover:text-sidebar-foreground p-1.5 rounded-lg hover:bg-sidebar-accent transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <SidebarContent collapsed={false} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile topbar */}
        <header className="md:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-card shadow-sm">
          <button onClick={() => setSidebarOpen(true)} className="text-foreground p-1.5 rounded-lg hover:bg-muted transition-colors" aria-label="Menu">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <img src="https://media.base44.com/images/public/69e5e12dfa74f3c6b8c1ecc2/dc7652360_2L-INTERLAG.png" alt="Interlag" className="w-14 h-14 object-contain" />
            <span className="font-black text-foreground text-sm tracking-widest uppercase">INTERLAG</span>
          </div>
         <div className="ml-auto flex items-center gap-2">
           <LivrableNotificationBell />
            <button onClick={toggleLang} className="px-2 py-1 text-xs rounded-md border border-border hover:bg-muted transition-colors font-medium">
             {lang.toUpperCase()}
              </button>
            </div>     
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet context={{ t, lang, user }} />
        </main>
      </div>
      
      <NotificationCenter />

      {/* PDF Quick View avec fallback */}
      {pdfBlob && (
        <PDFQuickView
          blob={pdfBlob}
          filename={pdfFilename}
          onClose={() => setPdfBlob(null)}
        />
      )}

      {/* Modale email avec sélecteur utilisateurs Azure AD */}
      {emailModal.open && emailModal.record && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-card rounded-xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border sticky top-0 bg-card z-10">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-primary" />
                <h2 className="font-semibold text-foreground">Envoyer par email</h2>
              </div>
              <button onClick={() => setEmailModal({ open: false, record: null, module: '' })}
                className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Sélecteur utilisateurs réutilisable */}
              <UserSelector
                value={emailToEmails}
                onChange={setEmailToEmails}
                label="Destinataires"
                placeholder="Rechercher un utilisateur..."
              />

              {/* Sujet */}
              <div>
                <label className="text-sm font-medium mb-1 block">Sujet *</label>
                <input value={emailSubject} onChange={e => setEmailSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>

              {/* Message avec formatage */}
              <div>
                <label className="text-sm font-medium mb-1 block">Message</label>
                <RichTextArea value={emailBody} onChange={setEmailBody} rows={4} placeholder="Rédigez votre message..." />
              </div>

              {/* Pièces jointes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Pièces jointes</label>
                  <button type="button" onClick={() => extraFileRef.current?.click()}
                    className="text-xs text-primary hover:underline flex items-center gap-1">
                    <Plus size={12} /> Ajouter
                  </button>
                  <input
                   ref={extraFileRef}
                   type="file"
                   multiple
                   className="hidden"
                   onChange={e => {
                   Array.from(e.target.files).forEach(file => {
             const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onloadend = () => {
                 setExtraFiles(prev => [
                 ...prev,
             {
                 id: Math.random().toString(36).slice(7),
                 filename: file.name,
                 size: file.size,
                 content: reader.result,
              }
               ]);
                  };
                    });
                        }}
                />              
                </div>

                {/* PDF principal */}
                 {getMainPdfUrl(emailModal.record) && (                 
                   <div className="flex items-center gap-2 p-2 bg-primary/5 border border-primary/20 rounded-lg">
                    <FileText size={14} className="text-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">
                        {[emailModal.record.numero, emailModal.record.titre].filter(Boolean).join(' — ') + '.pdf'}
                      </p>
                      <p className="text-xs text-muted-foreground">Document principal · 🔒 Auto</p>
                    </div>
                  </div>
                )}

                {/* Fichiers additionnels */}
                {extraFiles.map(f => (
                  <div key={f.id} className="flex items-center gap-2 p-2 bg-muted/40 rounded-lg">
                    <FileText size={14} className="text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{f.filename}</p>
                      <p className="text-xs text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</p>
                    </div>
                    <button onClick={() => setExtraFiles(prev => prev.filter(x => x.id !== f.id))}
                      className="text-destructive hover:text-destructive/70 shrink-0">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-2 px-5 py-4 border-t border-border justify-end sticky bottom-0 bg-card">
              <button onClick={() => setEmailModal({ open: false, record: null, module: '' })}
                className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
                Annuler
              </button>
              <button onClick={handleSendEmail} disabled={sendingEmail || emailToEmails.length === 0}
                className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium disabled:opacity-60">
                <Send className="w-4 h-4" />
                {sendingEmail ? 'Envoi...' : `Envoyer (${emailToEmails.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}