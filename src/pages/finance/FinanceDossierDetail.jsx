import RichTextEditor from '../../components/shared/RichTextEditor';
import FinanceDossierDocuments from '../../components/finance/FinanceDossierDocuments';
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  FinanceDossierService,
  FinanceActivityService,
  FinanceRefService,
  DailyReportService,
  DailyReportCardService,
  DailyReportPhaseService,
  DailyReportNoteService,
  DailyReportDelayService,
  DailyReportDeliveryService,
  DailyReportAttachmentService,
  SubcontractorEntryService,
} from '../../lib/financeService';
import DailyReportForm from './DailyReportForm';
import { InAppPdfViewer } from '../../components/pdf/InAppPdfViewer';
import { savePDFToDatabase } from '../../lib/pdfUtils.jsx';
import { base44 } from '@/api/base44Client';
import PostSaveChoiceModal from '../../components/shared/PostSaveChoiceModal';
import SharedEmailModal from '../../components/shared/SharedEmailModal';
import { exportDailyReportPDF, getDailyReportFilename } from '../../lib/pdf/pdfDailyReport';
import { notify } from '../../lib/useNotifications';
import {
  FINANCE_DOSSIER_STATUTS,
  ACTIVITY_GAUGE,
  WEATHER_OPTIONS,
  DAILY_REPORT_STATUTS,
  getGaugeColor,
  getGaugeLabel,
} from '../../lib/financeConstants';
import ApprovalPendingList from '../../components/finance/ApprovalPendingList';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Plus, Pencil, Trash2, X, Check,
  BarChart2, Clock, AlertTriangle, ChevronDown, ChevronUp,
  Calendar, Cloud, Users, Paperclip, Eye,
  Package, FileSignature, Wrench, CalendarCheck, ClipboardCheck, ShieldAlert, TrendingUp, ArrowRight, CheckCircle,
} from 'lucide-react';
// ── Constantes ──────────────────────────────────────────
const TABS = [
  { id: 'overview',    label: "Vue d'ensemble" },
  { id: 'main_oeuvre', label: "Main d'oeuvre" },
  { id: 'rapports',    label: 'Rapports journaliers' },
  { id: 'documents',   label: 'Documents' },
];

const inputCls =
  'w-full px-3 py-2 text-sm rounded-lg border border-input bg-background ' +
  'focus:outline-none focus:ring-2 focus:ring-primary/30';
const labelCls = 'block text-xs font-medium text-muted-foreground mb-1';

// ── Jauge visuelle ───────────────────────────────────────
function ActivityGauge({ used, max }) {
  const usedN = parseFloat(used) || 0;
  const maxN  = parseFloat(max)  || 0;
  const pct = maxN > 0 ? Math.min((usedN / maxN) * 100, 100) : 0;
  const over = maxN > 0 && usedN > maxN;
  const color = getGaugeColor(used, max);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{usedN}h / {maxN}h</span>
        <span className={over ? 'text-red-500 font-semibold' : ''}>
          {maxN > 0 ? Math.round((usedN / maxN) * 100) : 0}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div
          className={'h-full rounded-full transition-all ' + color}
          style={{ width: pct + '%' }}
        />
      </div>
      {over && (
        <p className="text-xs text-red-500 font-medium flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" />
          Dépassé de {used - max}h
        </p>
      )}
    </div>
  );
}

// ── Modal Activité (création + édition) ─────────────────
function ActivityModal({ dossier, activity, catalogOptions, onClose, onSaved }) {
  const isEdit = Boolean(activity?.id);
  const [form, setForm] = useState({
    nom_snapshot:  activity?.nom || activity?.nom_snapshot || '',
    catalog_id:    activity?.catalog_id || activity?.code_activite || '',
    max_heures:    activity?.max_heures    || '',
    notes:         activity?.notes         || '',
  });
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.nom_snapshot && !form.catalog_id) {
      notify("Le nom de l'activité est requis", 'error');
      return;
    }
    const maxH = parseFloat(form.max_heures) || 0;
    if (maxH <= 0) {
      notify('Les heures max doivent être > 0', 'error');
      return;
    }
    setLoading(true);
    try {
      const nom = form.nom_snapshot ||
        (catalogOptions.find(c => c.id === form.catalog_id)?.valeur || '');
      const usedH = parseFloat(activity?.heures_utilisees_cache) || 0;
      const payload = {
        dossier_id:              String(dossier.id || ''),
        dossier_titre:           String(dossier.titre || dossier.projet_nom || ''),
        numero_projet:           String(dossier.numero_projet || ''),
        nom:                     String(nom),
        code_activite:           String(form.catalog_id || ''),
        description:             String(form.notes || ''),
        statut:                  'active',
        max_heures:              String(maxH),
        heures_utilisees_cache:  String(usedH),
        heures_restantes_cache:  String(Math.max(0, maxH - usedH)),
        notes:                   String(form.notes || ''),
      };
      if (isEdit) {
        await FinanceActivityService.update(activity.id, payload);
        notify('Activité mise à jour', 'success');
      } else {
        await FinanceActivityService.create(payload);
        notify('Activité créée', 'success');
      }
      onSaved();
    } catch (e) {
      console.error('[ActivityModal]', e);
      notify('Erreur: ' + (e?.message || String(e)), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            {isEdit ? "Modifier l'activité" : 'Nouvelle activité'}
          </h2>
          <button type="button" onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nom depuis catalogue OU libre */}
        <div>
          <label className={labelCls}>Activité *</label>
          {catalogOptions.length > 0 ? (
            <>
              <select value={form.catalog_id}
                onChange={e => {
                  const id = e.target.value;
                  const nom = catalogOptions.find(c => c.id === id)?.valeur || '';
                  setForm(f => ({ ...f, catalog_id: id, nom_snapshot: nom }));
                }}
                className={inputCls + ' mb-2'}>
                <option value="">— Choisir depuis le catalogue —</option>
                {catalogOptions.map(c => (
                  <option key={c.id} value={c.id}>{c.valeur}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mb-1">Ou saisir un nom libre :</p>
            </>
          ) : null}
          <input type="text" value={form.nom_snapshot}
            onChange={e => set('nom_snapshot', e.target.value)}
            placeholder="Nom de l'activité…"
            className={inputCls} />
        </div>

        <div>
          <label className={labelCls}>Heures max *</label>
          <input type="number" min="1" step="0.5" value={form.max_heures}
            onChange={e => set('max_heures', e.target.value)}
            placeholder="Ex: 200"
            className={inputCls} />
        </div>

        <div>
          <label className={labelCls}>Notes</label>
          <RichTextEditor value={form.notes||''} onChange={v => set('notes', v)}
            placeholder="Notes optionnelles…" minHeight="80px"/>
        </div>

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
            Annuler
          </button>
          <button type="button" onClick={handleSave} disabled={loading}
            className="flex-1 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
            {loading ? 'Sauvegarde…' : (isEdit ? 'Mettre à jour' : 'Créer')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── ActivityCard collapsible (Phase 6) ─────────────────────
function ActivityCard({ act, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState([]);
  const [loadingE, setLoadingE] = useState(false);
  const loadEntries = async () => {
    if (entries.length > 0) return;
    setLoadingE(true);
    const list = await SubcontractorEntryService.listByActivity(act.id);
    setEntries(list || []);
    setLoadingE(false);
  };
  const toggle = () => { setOpen(o => !o); if (!open) loadEntries(); };
  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{act.nom || act.nom_snapshot || '—'}</p>
            {act.notes && <p className="text-xs text-muted-foreground mt-0.5 truncate">{act.notes}</p>}
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button type="button" onClick={onEdit} title="Modifier"
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-primary">
              <Pencil className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={onDelete} title="Supprimer"
              className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
              <Trash2 className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={toggle}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
              {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
        <ActivityGauge used={parseFloat(act.heures_utilisees_cache)||0} max={parseFloat(act.max_heures)||0} />
      </div>
      {open && (
        <div className="border-t border-border px-4 pb-3 pt-2">
          {loadingE ? <p className="text-xs text-muted-foreground py-2">Chargement...</p>
          : entries.length === 0 ? <p className="text-xs text-muted-foreground py-2">Aucune entree sous-traitant</p>
          : (
            <table className="w-full text-xs"><thead><tr className="bg-muted/30">
              <th className="text-left px-2 py-1.5 font-semibold text-muted-foreground">Entreprise</th>
              <th className="text-right px-2 py-1.5 font-semibold text-muted-foreground">Heures</th>
            </tr></thead><tbody>
              {entries.map((e, i) => (
                <tr key={e.id || i} className="border-t border-border/40 hover:bg-muted/20">
                  <td className="px-2 py-1.5 font-medium text-foreground">{e.entreprise || 'N/A'}</td>
                  <td className="px-2 py-1.5 text-right font-semibold text-primary">{(e.total_hours_cached||0).toFixed(1)}h</td>
                </tr>
              ))}
            </tbody><tfoot><tr className="border-t-2 border-border bg-muted/20">
              <td className="px-2 py-1.5 font-semibold">Total</td>
              <td className="px-2 py-1.5 text-right font-bold text-primary">
                {entries.reduce((s,e)=>s+(e.total_hours_cached||0),0).toFixed(1)}h
              </td>
            </tr></tfoot></table>
          )}
        </div>
      )}
    </div>
  );
}

// ── Onglet Main d'oeuvre ─────────────────────────────────
function MainOeuvreTab({ dossier }) {
  const [activities, setActivities]       = useState([]);
  const [catalogOptions, setCatalogOptions] = useState([]);
  const [loading, setLoading]             = useState(true);
  const [showModal, setShowModal]         = useState(false);
  const [editItem, setEditItem]           = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = async () => {
    setLoading(true);
    const [acts, cats] = await Promise.all([
      FinanceActivityService.listByDossier(dossier.id),
      FinanceRefService.getActivityCatalog(),
    ]);
    setActivities((acts || []).sort((a, b) => (a.nom || a.nom_snapshot || '').localeCompare(b.nom || b.nom_snapshot || '')));
    setCatalogOptions((cats || []).filter(c => c.actif !== false));
    setLoading(false);
  };

  useEffect(() => { if (dossier?.id) load(); }, [dossier?.id]);

  const handleDelete = async (id) => {
    await FinanceActivityService.delete(id);
    notify('Activité supprimée', 'success');
    setConfirmDelete(null);
    load();
  };

  // KPIs onglet
  const totalHeures    = activities.reduce((s, a) => s + (parseFloat(a.heures_utilisees_cache) || 0), 0);
  const totalMax       = activities.reduce((s, a) => s + (parseFloat(a.max_heures) || 0), 0);
  const nbDepassees    = activities.filter(a => (parseFloat(a.heures_utilisees_cache) || 0) > (parseFloat(a.max_heures) || 0)).length;

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Activités',        value: activities.length,            icon: BarChart2,      color: 'text-primary' },
          { label: 'Heures consommées', value: totalHeures + 'h',           icon: Clock,          color: 'text-blue-600' },
          { label: 'Dépassées',        value: nbDepassees,                   icon: AlertTriangle,  color: 'text-red-500' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card rounded-xl border border-border p-3 flex items-center gap-3">
            <Icon className={'w-5 h-5 flex-shrink-0 ' + color} />
            <div>
              <p className="text-lg font-bold text-foreground">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* En-tête + bouton ajout */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          Activités ({activities.length})
        </h3>
        <div className="flex items-center gap-2">
          <button type="button"
            onClick={async () => {
              await FinanceActivityService.recalcAllForDossier(dossier.id);
              notify("Heures recalculees", "success");
              load();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:bg-muted">
            <Clock className="w-3.5 h-3.5" /> Recalculer
          </button>
          <button type="button"
            onClick={() => { setEditItem(null); setShowModal(true); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90">
            <Plus className="w-3.5 h-3.5" />
            Ajouter
          </button>
        </div>
      </div>

      {/* Liste activités */}
      {loading ? (
        <p className="text-sm text-muted-foreground text-center py-8">Chargement…</p>
      ) : activities.length === 0 ? (
        <div className="text-center py-12 space-y-2">
          <BarChart2 className="w-10 h-10 text-muted-foreground/30 mx-auto" />
          <p className="text-sm text-muted-foreground">Aucune activité — ajoutez-en une</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activities.map(act => (
            <ActivityCard key={act.id} act={act}
              onEdit={() => { setEditItem(act); setShowModal(true); }}
              onDelete={() => setConfirmDelete(act)} />
          ))}
        </div>
      )}

      {/* Modal activité */}
      {showModal && (
        <ActivityModal
          dossier={dossier}
          activity={editItem}
          catalogOptions={catalogOptions}
          onClose={() => { setShowModal(false); setEditItem(null); }}
          onSaved={() => { setShowModal(false); setEditItem(null); load(); }}
        />
      )}

      {/* Confirm delete */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-card rounded-xl border border-border shadow-xl p-5 w-full max-w-sm space-y-4">
            <p className="text-sm font-medium text-foreground">
              Supprimer <span className="font-bold">{confirmDelete.nom || confirmDelete.nom_snapshot || ""}</span> ?
            </p>
            <p className="text-xs text-muted-foreground">
              Cette action est irréversible. Les heures associées seront perdues.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmDelete(null)}
                className="flex-1 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">
                Annuler
              </button>
              <button type="button" onClick={() => handleDelete(confirmDelete.id)}
                className="flex-1 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm hover:bg-destructive/90 transition-colors">
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Stub onglets futurs ──────────────────────────────────
function StatutPill({ statut }) {
  const s = DAILY_REPORT_STATUTS.find(x => x.value === statut);
  if (!s) return null;
  return <span className={'text-xs font-medium px-2 py-0.5 rounded-full ' + s.color}>{s.label}</span>;
}

function MeteoIcon({ meteo }) {
  const w = WEATHER_OPTIONS.find(x => x.value === meteo);
  return w ? <span title={w.label}>{w.icon}</span> : null;
}

function RapportsTab({ dossier }) {
  const navigate = useNavigate();
  const [reports, setReports]       = useState([]);
  const [loading, setLoading]       = useState(true);
  const [showForm, setShowForm]     = useState(false);
  const [editReport, setEditReport] = useState(null);
  const [viewReport, setViewReport] = useState(null);
  const [presencesMap, setPresencesMap] = useState({});
  const [confirmDel, setConfirmDel] = useState(null);
  const [pdfViewer,  setPdfViewer]  = useState(null);
  const [pdfLoading, setPdfLoading] = useState(null); // reportId en cours
  const [postSaveModal, setPostSaveModal] = useState(null);
  const [emailModal,    setEmailModal]    = useState(null);

  const load = async () => {
    setLoading(true);
    const list = await DailyReportService.listByDossier(dossier.id);
    const sorted = (list || []).sort((a, b) => {
      if (a.date_rapport < b.date_rapport) return 1;
      if (a.date_rapport > b.date_rapport) return -1;
      return 0;
    });
    setReports(sorted);
    setLoading(false);
  };

  useEffect(() => { if (dossier?.id) load(); }, [dossier?.id]);

  const openView = async (report) => {
    setViewReport(report);
    const pres = await DailyReportCardService.listByReport(report.id);
    setPresencesMap(prev => ({ ...prev, [report.id]: pres || [] }));
  };

  const handleViewPdf = async (r) => {
    // Toujours régénérer pour avoir les données les plus récentes (cartes, notes, etc.)
    setPdfLoading(r.id);
    try {
      const [cards, notes, delays, deliveries, attachments] = await Promise.all([
        DailyReportCardService.listByReport(r.id),
        DailyReportNoteService.listByReport(r.id),
        DailyReportDelayService.listByReport(r.id),
        DailyReportDeliveryService.listByReport(r.id),
        DailyReportAttachmentService.listByReport(r.id),
      ]);
      const { exportDailyReportPDF, getDailyReportFilename } = await import('../../lib/pdf/pdfDailyReport');
      const pdf = await exportDailyReportPDF(r, {
        dossier,
        cards:       cards       || [],
        notes:       notes       || [],
        delays:      delays      || [],
        deliveries:  deliveries  || [],
        attachments: attachments || [],
      });
      const filename = getDailyReportFilename(r);
      const url = await savePDFToDatabase(pdf, filename, base44.entities.DailyReport, r.id, 'rapports', { noDownload: true });
      if (url) {
        setPdfViewer({ url, item: { ...r, pdf_url: url } });
        setReports(prev => prev.map(x => x.id === r.id ? { ...x, pdf_url: url } : x));
      }
    } catch (e) {
      console.error('[handleViewPdf]', e);
      notify('Erreur lors de la génération du PDF', 'error');
    } finally {
      setPdfLoading(null);
    }
  };

  const handleDelete = async (id) => {
    await DailyReportService.delete(id);
    notify('Rapport supprimé', 'success');
    setConfirmDel(null);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          Rapports journaliers ({reports.length})
        </h3>
        <button type="button"
          onClick={() => { setEditReport(null); setShowForm(true); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-3.5 h-3.5" />
          Nouveau rapport
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground text-center py-8">Chargement…</p>
      ) : reports.length === 0 ? (
        <div className="text-center py-12 space-y-2">
          <Calendar className="w-10 h-10 text-muted-foreground/30 mx-auto" />
          <p className="text-sm text-muted-foreground">Aucun rapport — créez le premier</p>
        </div>
      ) : (
        <div className="space-y-2">
          {reports.map(r => (
            <div key={r.id} className="bg-card rounded-xl border border-border p-3 hover:border-primary/30 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-foreground font-mono">{r.numero || '—'}</span>
                    <span className="text-sm text-muted-foreground">
                      {r.date_rapport ? new Date(r.date_rapport + 'T12:00:00').toLocaleDateString('fr-CA', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                    </span>
                    <StatutPill statut={r.statut} />
                    {r.meteo && <MeteoIcon meteo={r.meteo} />}
                    {r.temperature != null && <span className="text-xs text-muted-foreground">{r.temperature}°C</span>}
                  </div>
                  {(r.notes_generales||r.description_generale) && <p className="text-xs text-muted-foreground mt-0.5 truncate" dangerouslySetInnerHTML={{__html:(r.notes_generales||r.description_generale)?.replace(/<[^>]*>/g,'')?.slice(0,100)}}/>
}
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {/* 👁 VUE PDF — même logique que ODCP/Livrable */}
                  <button type="button" onClick={() => handleViewPdf(r)} disabled={pdfLoading === r.id}
                    className="p-1.5 rounded-lg hover:bg-orange-50 text-orange-400 hover:text-orange-600 transition-colors" title="Voir le PDF">
                    {pdfLoading === r.id
                      ? <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" strokeOpacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10"/></svg>
                      : <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>}
                  </button>
                  {/* 📋 DÉTAIL — navigation vers la page de détail */}
                  <button type="button" onClick={() => navigate('/finance/' + dossier.id + '/rapport/' + r.id)}
                    className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="Ouvrir le détail">
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14,2 14,8 20,8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10,9 9,9 8,9"/></svg>
                  </button>
                  <button type="button" onClick={() => { setEditReport(r); setShowForm(true); }}
                    className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-primary transition-colors" title="Modifier">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => setConfirmDel(r)}
                    className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Supprimer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <DailyReportForm
          dossier={dossier}
          report={editReport}
          onClose={() => { setShowForm(false); setEditReport(null); }}
          onSaved={async (savedReport) => {
              setShowForm(false); setEditReport(null);
              await load();
              // Petit délai pour s'assurer que les PJ sont bien écrites en DB
              await new Promise(r => setTimeout(r, 1000));
              const [cards, notes, delays, deliveries, atts] = await Promise.all([
                DailyReportCardService.listByReport(savedReport.id),
                DailyReportNoteService.listByReport(savedReport.id),
                DailyReportDelayService.listByReport(savedReport.id),
                DailyReportDeliveryService.listByReport(savedReport.id),
                DailyReportAttachmentService.listByReport(savedReport.id),
              ]);
              setPostSaveModal({ report: savedReport, cards: cards||[], notes: notes||[], delays: delays||[], deliveries: deliveries||[], attachments: atts||[] });
            }}
        />
      )}

      {viewReport && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="bg-card w-full sm:max-w-xl sm:rounded-2xl border border-border shadow-2xl flex flex-col max-h-screen sm:max-h-[88vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground font-mono">{viewReport.numero}</h2>
                  <StatutPill statut={viewReport.statut} />
                  {viewReport.meteo && <MeteoIcon meteo={viewReport.meteo} />}
                </div>
                <p className="text-xs text-muted-foreground">
                  {viewReport.date_rapport ? new Date(viewReport.date_rapport + 'T12:00:00').toLocaleDateString('fr-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : ''}
                  {viewReport.temperature != null ? ' — ' + viewReport.temperature + '°C' : ''}
                </p>
              </div>
              <button type="button" onClick={() => setViewReport(null)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {(viewReport.notes_generales||viewReport.description_generale) && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Description générale</p>
                  <div className="text-sm text-foreground" dangerouslySetInnerHTML={{__html:viewReport.notes_generales||viewReport.description_generale||''}}/>
                </div>
              )}
              {presencesMap[viewReport.id] && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">
                    Présences ({(presencesMap[viewReport.id] || []).filter(p => p.present).length} présents)
                  </p>
                  <div className="space-y-1">
                    {(presencesMap[viewReport.id] || []).filter(p => p.present).map(p => (
                      <div key={p.id} className="flex items-center gap-2 text-xs bg-green-50 rounded-lg px-3 py-1.5 border border-green-100">
                        <Users className="w-3 h-3 text-green-600" />
                        <span className="font-medium text-foreground">{p.user_name || p.azure_user_id}</span>
                        {p.heure_arrivee && <span className="text-muted-foreground">{p.heure_arrivee} → {p.heure_depart || '?'}</span>}
                        {p.note && <span className="text-muted-foreground italic">{p.note}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {viewReport.notes && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Notes de chantier</p>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{viewReport.notes}</p>
                </div>
              )}
              {viewReport.commentaires && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Commentaires</p>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{viewReport.commentaires}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <PostSaveChoiceModal
        open={!!postSaveModal}
        documentLabel={postSaveModal?.report?.numero || ''}
        onSaveOnly={() => setPostSaveModal(null)}
        onSendEmail={async () => {
          const pm = postSaveModal;
          if (!pm) { setPostSaveModal(null); return; }
          try {
            const pdf = await exportDailyReportPDF(pm.report, { dossier, cards: pm.cards, notes: pm.notes, delays: pm.delays, deliveries: pm.deliveries, attachments: pm.attachments });
            const filename = getDailyReportFilename(pm.report);
            const url = await savePDFToDatabase(pdf, filename, base44.entities.DailyReport, pm.report.id, 'rapports', { noDownload: true });
            setEmailModal({ ...pm.report, pdf_url: url || pm.report.pdf_url, _extras: pm });
          } catch(e) { console.error('[PostSave→email]', e); setEmailModal({ ...pm.report, _extras: pm }); }
          setPostSaveModal(null);
        }}
      />
      <SharedEmailModal
        isOpen={!!emailModal}
        onClose={() => setEmailModal(null)}
        defaultSubject={'Rapport journalier ' + (emailModal?.numero || '') + ' — ' + (emailModal?.projet_nom || dossier?.projet_nom || '')}
        defaultBody={'Bonjour,\n\nVeuillez trouver ci-joint le rapport journalier ' + (emailModal?.numero || '') + '.\n\nDate : ' + (emailModal?.date_rapport || '—') + '\nProjet : ' + (emailModal?.projet_nom || dossier?.projet_nom || '—') + '\nDossier : ' + (dossier?.titre || '—') + '\n\nCordialement,\nInterlag Construction'}
        pdfFilename={emailModal ? getDailyReportFilename(emailModal) : 'RJ.pdf'}
        pdfUrl={emailModal?.pdf_url && !emailModal.pdf_url?.startsWith('blob:') ? emailModal.pdf_url : null}
        pdfGeneratorFn={emailModal ? async () => exportDailyReportPDF(emailModal, { dossier, cards: emailModal._extras?.cards||[], notes: emailModal._extras?.notes||[], delays: emailModal._extras?.delays||[], deliveries: emailModal._extras?.deliveries||[], attachments: emailModal._extras?.attachments||[] }) : null}
        moduleName="RapportJournalier"
      />
      {pdfViewer?.url && (
        <InAppPdfViewer url={pdfViewer.url} item={pdfViewer.item} onClose={() => setPdfViewer(null)} />
      )}

      {confirmDel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-card rounded-xl border border-border shadow-xl p-5 w-full max-w-sm space-y-4">
            <p className="text-sm font-medium text-foreground">Supprimer <span className="font-bold">{confirmDel.numero}</span> du {confirmDel.date_rapport} ?</p>
            <p className="text-xs text-muted-foreground">Les présences et pièces jointes associées seront également supprimées.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmDel(null)} className="flex-1 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">Annuler</button>
              <button type="button" onClick={() => handleDelete(confirmDel.id)} className="flex-1 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm hover:bg-destructive/90 transition-colors">Supprimer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OverviewTab({ dossier }) {
  const [activities, setActivities] = useState([]);
  const [reports, setReports]       = useState([]);
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    if (!dossier?.id) return;
    const load = async () => {
      setLoading(true);
      const [acts, rpts] = await Promise.all([
        FinanceActivityService.listByDossier(dossier.id),
        DailyReportService.listByDossier(dossier.id),
      ]);
      setActivities(acts || []);
      setReports(rpts || []);
      setLoading(false);
    };
    load();
  }, [dossier?.id]);

  if (loading) return (
    <div className="text-center py-12">
      <p className="text-sm text-muted-foreground">Chargement...</p>
    </div>
  );

  // KPIs heures
  const totalMax    = activities.reduce((s, a) => s + (parseFloat(a.max_heures) || 0), 0);
  const totalUsed   = activities.reduce((s, a) => s + (parseFloat(a.heures_utilisees_cache) || 0), 0);
  const totalLeft   = totalMax - totalUsed;
  const pctUsed     = totalMax > 0 ? Math.round((totalUsed / totalMax) * 100) : 0;
  const nbDepassees = activities.filter(a => (parseFloat(a.heures_utilisees_cache) || 0) > (parseFloat(a.max_heures) || 0)).length;
  const nbOk        = activities.filter(a => (parseFloat(a.heures_utilisees_cache) || 0) <= (parseFloat(a.max_heures) || 0) * 0.8).length;
  const nbWarning   = activities.length - nbOk - nbDepassees;

  // KPIs rapports
  const nbRapports  = reports.length;
  const nbValides   = reports.filter(r => r.statut === 'valide').length;
  const nbBrouillons= reports.filter(r => r.statut === 'brouillon').length;
  const totalHCartes= reports.reduce((s, r) => s + (r.total_heures_cache || 0), 0);

  // Couleur jauge globale
  const gaugeColor = pctUsed > 100 ? 'bg-red-500' : pctUsed > 80 ? 'bg-orange-400' : 'bg-green-500';

  return (
    <div className="space-y-6 p-1">

      {/* ── KPIs globaux ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Heures allouées',  value: totalMax + 'h',   color: 'text-foreground',   sub: 'budget total' },
          { label: 'Heures utilisées', value: totalUsed + 'h',  color: 'text-primary',      sub: pctUsed + '% du budget' },
          { label: 'Heures restantes', value: totalLeft + 'h',  color: totalLeft < 0 ? 'text-red-500' : 'text-green-600', sub: totalLeft < 0 ? 'DÉPASSÉ' : 'disponibles' },
          { label: 'Activités',        value: activities.length, color: 'text-foreground',  sub: nbDepassees + ' dépassée(s)' },
        ].map(({ label, value, color, sub }) => (
          <div key={label} className="bg-card rounded-xl border border-border p-3 space-y-0.5">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={'text-xl font-bold ' + color}>{value}</p>
            <p className="text-xs text-muted-foreground">{sub}</p>
          </div>
        ))}
      </div>

      {/* ── Jauge globale budget heures ── */}
      {totalMax > 0 && (
        <div className="bg-card rounded-xl border border-border p-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-foreground">Budget heures global</span>
            <span className={pctUsed > 100 ? 'text-red-500 font-bold' : 'text-muted-foreground'}>
              {totalUsed}h / {totalMax}h ({pctUsed}%)
            </span>
          </div>
          <div className="h-3 rounded-full bg-muted overflow-hidden">
            <div className={'h-full rounded-full transition-all ' + gaugeColor}
              style={{ width: Math.min(pctUsed, 100) + '%' }} />
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" /> {nbOk} normale(s)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-400 inline-block" /> {nbWarning} en alerte
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> {nbDepassees} dépassée(s)
            </span>
          </div>
        </div>
      )}

      {/* ── Détail par activité ── */}
      {activities.length > 0 && (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground">Détail par activité ({activities.length})</h3>
          </div>
          <div className="divide-y divide-border">
            {activities
              .sort((a, b) => (b.heures_utilisees_cache || 0) - (parseFloat(a.heures_utilisees_cache) || 0))
              .map(act => {
                const used = act.heures_utilisees_cache || 0;
                const max  = act.max_heures || 0;
                const pct  = max > 0 ? Math.min((used / max) * 100, 100) : 0;
                const over = used > max && max > 0;
                const warn = !over && pct > 80;
                const barColor = over ? 'bg-red-500' : warn ? 'bg-orange-400' : 'bg-green-500';
                return (
                  <div key={act.id} className="px-4 py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground truncate flex-1">{act.nom_snapshot || '—'}</span>
                      <span className={'text-xs font-semibold px-2 py-0.5 rounded-full ' +
                        (over ? 'bg-red-50 text-red-600' : warn ? 'bg-orange-50 text-orange-600' : 'bg-green-50 text-green-700')}>
                        {used}h / {max}h
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className={'h-full rounded-full ' + barColor} style={{ width: pct + '%' }} />
                    </div>
                    {over && (
                      <p className="text-xs text-red-500 font-medium">
                        ⚠ Dépassé de {(used - max).toFixed(1)}h
                      </p>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ── Modules du projet ── */}
      {dossier.projet_id && (() => {
        const pid = dossier.projet_id;
        const projectModules = [
          { key: 'livrables',   label: 'Livrables',                       href: `/projets/${pid}/livrables`,   icon: Package,       color: 'bg-teal-100 text-teal-700',    desc: 'Documents, plans, rapports' },
          { key: 'odcp',        label: 'Ordre de changement potentiel',   href: `/projets/${pid}/odcp`,        icon: FileSignature, color: 'bg-indigo-100 text-indigo-700', desc: 'Ordres de changement de prix' },
          { key: 'bt',          label: 'Billet de temps et matériaux',    href: `/projets/${pid}/bt`,          icon: Wrench,        color: 'bg-orange-100 text-orange-700', desc: 'Main-d\'œuvre, équipement, matériaux' },
          { key: 'reunions',    label: 'Réunions',                        href: `/projets/${pid}/reunions`,    icon: CalendarCheck, color: 'bg-purple-100 text-purple-700', desc: 'Réunions de chantier, SST' },
          { key: 'inspections', label: 'Inspections',                     href: `/projets/${pid}/inspections`, icon: ClipboardCheck,color: 'bg-cyan-100 text-cyan-700',     desc: 'Contrôle qualité, conformité' },
          { key: 'observations',label: 'Observations',                    href: `/projets/${pid}/observations`,icon: Eye,       color: 'bg-emerald-100 text-emerald-700',desc: 'Observations de chantier SSTE' },
          { key: 'incidents',   label: 'Incidents',                       href: `/projets/${pid}/incidents`,   icon: ShieldAlert,   color: 'bg-red-100 text-red-700',       desc: 'Accidents, quasi-accidents, incidents' },
        ];
        return (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Modules du projet</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {projectModules.map(({ key, label, href, icon: Icon, color, desc }) => (
                <Link key={key} to={href}
                  className="group bg-card rounded-xl border border-border p-4 hover:shadow-md transition-all hover:-translate-y-0.5 flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center flex-shrink-0`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{label}</p>
                    <p className="text-xs text-muted-foreground truncate">{desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        );
      })()}

      {/* ── Rapports journaliers ── */}
      <div className="bg-card rounded-xl border border-border p-4 space-y-3">
        <h3 className="text-sm font-semibold text-foreground">Rapports journaliers</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total',      value: nbRapports,   color: 'text-foreground' },
            { label: 'Validés',    value: nbValides,    color: 'text-green-600'  },
            { label: 'Brouillons', value: nbBrouillons, color: 'text-muted-foreground' },
          ].map(({ label, value, color }) => (
            <div key={label} className="text-center p-2 rounded-lg bg-muted/30">
              <p className={'text-2xl font-bold ' + color}>{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
        {reports.length > 0 && (
          <div className="space-y-1 pt-1">
            <p className="text-xs font-medium text-muted-foreground mb-2">5 derniers rapports</p>
            {reports
              .sort((a, b) => (b.date_rapport || '').localeCompare(a.date_rapport || ''))
              .slice(0, 5)
              .map(r => {
                const s = DAILY_REPORT_STATUTS.find(x => x.value === r.statut);
                return (
                  <div key={r.id} className="flex items-center justify-between text-xs py-1.5 border-b border-border/40 last:border-0">
                    <span className="font-mono text-foreground font-medium">{r.numero || '—'}</span>
                    <span className="text-muted-foreground">
                      {r.date_rapport ? new Date(r.date_rapport + 'T12:00:00').toLocaleDateString('fr-CA') : ''}
                    </span>
                    {s && <span className={'px-2 py-0.5 rounded-full font-medium ' + s.color}>{s.label}</span>}
                  </div>
                );
              })}
          </div>
        )}
        {reports.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-2">Aucun rapport encore créé</p>
        )}
      </div>

    </div>
  );
}

// ── Page détail dossier ──────────────────────────────────
export default function FinanceDossierDetail() {
  const { dossierId } = useParams();
  const navigate      = useNavigate();
  const [dossier, setDossier]   = useState(null);
  const [loading, setLoading]   = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const location = useLocation();

  useEffect(() => {
    if (!dossierId) return;
    setLoading(true);
    FinanceDossierService.get(dossierId)
      .then(d => { setDossier(d); setLoading(false); })
      .catch(() => { notify('Dossier introuvable', 'error'); setLoading(false); navigate('/finance'); });
  }, [dossierId]);

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const tabParam = queryParams.get('tab');
    if (tabParam && TABS.some(tab => tab.id === tabParam)) {
      setActiveTab(tabParam);
    }
  }, [location.search]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-sm text-muted-foreground">Chargement…</p>
      </div>
    );
  }

  if (!dossier) return null;

  const statutInfo = FINANCE_DOSSIER_STATUTS.find(s => s.value === dossier.statut) || FINANCE_DOSSIER_STATUTS[0];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
       <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-background/80 backdrop-blur-sm flex-shrink-0">
         <button type="button" onClick={() => navigate('/finance')}
           className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors flex-shrink-0"
           title="Retour au tableau de bord projet">
           <ArrowLeft className="w-4 h-4" />
         </button>

         <div className="flex-1 min-w-0">
           <div className="flex items-center gap-2 flex-wrap">
             {dossier.numero && (
               <span className="text-xs font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                 {dossier.numero}
               </span>
             )}
             <h1 className="text-base font-semibold text-foreground truncate">
               {dossier.titre || dossier.azure_project_name || dossier.projet_nom || 'Dossier sans nom'}
             </h1>
             <span className={'text-xs font-medium px-2 py-0.5 rounded-full ' + statutInfo.color}>
               {statutInfo.label}
             </span>
           </div>
           <p className="text-xs text-muted-foreground font-mono">
             {[dossier.numero_projet || dossier.azure_project_code, dossier.projet_nom].filter(Boolean).join(' · ')}
           </p>
         </div>
         {dossier.projet_id && (
           <Link to={`/projets/${dossier.projet_id}/detail`}
             className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-xs font-medium whitespace-nowrap">
             <BarChart2 className="w-4 h-4" />
             <span className="hidden sm:inline">Projet détail</span>
           </Link>
         )}
       </div>

      {/* Validations en attente (superviseurs uniquement) */}
      <div className="px-6 py-4 border-b border-border bg-background/60">
        <ApprovalPendingList dossierId={dossier.id} />
      </div>

      {/* Onglets */}
      <div className="flex border-b border-border bg-background/60 flex-shrink-0 px-6 overflow-x-auto">
        {TABS.map(tab => (
          <button key={tab.id} type="button"
            onClick={() => setActiveTab(tab.id)}
            className={
              'px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ' +
              (activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground')
            }>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Contenu onglet */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'main_oeuvre' && <MainOeuvreTab dossier={dossier} />}
        {activeTab === 'rapports'    && <RapportsTab   dossier={dossier} />}
        {activeTab === 'overview'    && <OverviewTab   dossier={dossier} />}
        {activeTab === 'documents'   && <FinanceDossierDocuments dossier={dossier} />}
      </div>
    </div>
  );
}