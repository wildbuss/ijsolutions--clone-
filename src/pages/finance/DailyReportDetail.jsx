/**
 * DailyReportDetail.jsx — Detail d'un rapport journalier
 * Route : /finance/:dossierId/rapport/:reportId
 * Affiche : header rapport + sections saisies + liste des phases
 */
import { useState, useEffect } from 'react';
import { InAppPdfViewer } from '../../components/pdf/InAppPdfViewer';
import { savePDFToDatabase } from '../../lib/pdfUtils.jsx';
import { base44 } from '@/api/base44Client';
import { useParams, useNavigate } from 'react-router-dom';
import {
  DailyReportService,
  DailyReportPhaseService,
  DailyReportCardService,
  DailyReportNoteService,
  DailyReportDelayService,
  DailyReportDeliveryService,
  DailyReportAttachmentService,
  FinanceDossierService,
  SubcontractorEntryService,
} from '../../lib/financeService';
import { WEATHER_OPTIONS, DAILY_REPORT_STATUTS, formatPhaseNumber } from '../../lib/financeConstants';
import { notify } from '../../lib/useNotifications';
import { DailyReportApprovalService, ApprovalHelpers } from '../../lib/financeApprovalService';
import DailyReportForm from './DailyReportForm';
import PhaseForm from './PhaseForm';
import AttachmentsSection from '../../components/finance/AttachmentsSection';
import { SupervisorActions, ApprovalStatusBadge, ApprovalHistory } from '../../components/finance/ApprovalActions';
import {
  ArrowLeft, Plus, Pencil, Trash2, ChevronDown, ChevronUp,
  Users, FileText, AlertTriangle, Truck, Calendar, Clock, Paperclip,
  Send, CheckCircle, XCircle,
} from 'lucide-react';

const lbl = 'block text-xs font-medium text-muted-foreground mb-1';

function StatutPill({ statut }) {
  const s = DAILY_REPORT_STATUTS.find(x => x.value === statut);
  if (!s) return null;
  return <span className={'text-xs font-medium px-2 py-0.5 rounded-full ' + s.color}>{s.label}</span>;
}

function MeteoIcon({ meteo }) {
  const w = WEATHER_OPTIONS.find(x => x.value === meteo);
  return w ? <span title={w.label} className="text-base">{w.icon}</span> : null;
}

// Card résumé d'une phase
function PhaseCard({ phase, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const [subs, setSubs] = useState([]);
  const [loadingSubs, setLoadingSubs] = useState(false);

  const loadSubs = async () => {
    if (subs.length > 0) return;
    setLoadingSubs(true);
    const list = await SubcontractorEntryService.listByPhase(phase.id);
    setSubs(list || []);
    setLoadingSubs(false);
  };

  const toggleOpen = () => {
    setOpen(o => !o);
    if (!open) loadSubs();
  };

  const totalH = subs.reduce((s, e) => s + (e.total_hours_cached || 0), 0);

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Numero phase */}
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <span className="text-xs font-bold text-primary">{phase.phase_number}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-foreground">{formatPhaseNumber(phase.phase_number)}</span>
            {phase.meteo && <MeteoIcon meteo={phase.meteo} />}
            {(phase.phases_tags || []).length > 0 && (
              <span className="text-xs text-muted-foreground bg-muted/50 px-2 py-0.5 rounded-full">
                {(phase.phases_tags || []).join(', ')}
              </span>
            )}
            {totalH > 0 && (
              <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                {totalH.toFixed(1)}h
              </span>
            )}
          </div>
          {phase.adresse && <p className="text-xs text-muted-foreground truncate mt-0.5">{phase.adresse}</p>}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button type="button" onClick={onEdit} title="Modifier"
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-primary transition-colors">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onDelete} title="Supprimer"
            className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={toggleOpen}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="px-4 pb-3 pt-1 border-t border-border space-y-2">
          {phase.notes && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-0.5">Notes</p>
              <p className="text-xs text-foreground whitespace-pre-wrap">{phase.notes}</p>
            </div>
          )}
          {loadingSubs ? (
            <p className="text-xs text-muted-foreground">Chargement sous-traitants...</p>
          ) : subs.length > 0 ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Sous-traitants ({subs.length})</p>
              {subs.map(s => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1 border-b border-border/50 last:border-0">
                  <span className="font-medium text-foreground">{s.entreprise || 'N/A'}</span>
                  <span className="text-muted-foreground">{s.activite_nom || ''}</span>
                  <span className="text-blue-600 font-medium">{(s.total_hours_cached || 0).toFixed(1)}h</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Aucun sous-traitant</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function DailyReportDetail() {
  const { dossierId, reportId } = useParams();
  const navigate = useNavigate();

  const [report, setReport]       = useState(null);
  const [dossier, setDossier]     = useState(null);
  const [phases, setPhases]       = useState([]);
  const [cards, setCards]         = useState([]);
  const [notes, setNotes]         = useState([]);
  const [delays, setDelays]       = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [attachments, setAttachments]  = useState([]);
  const [loading, setLoading]     = useState(true);

  // Modals
  const [showEditReport, setShowEditReport] = useState(false);
  const [showPhaseForm, setShowPhaseForm]   = useState(false);
  const [editPhase, setEditPhase]           = useState(null);
  const [confirmDelPhase, setConfirmDelPhase] = useState(null);
  const [activeSection, setActiveSection]   = useState('phases');
  const [pdfViewer,  setPdfViewer]  = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [approval, setApproval]     = useState(null);
  const [approvalLoading, setApprovalLoading] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);

  const load = async () => {
    setLoading(true);
    const [rpt, dos, appr] = await Promise.all([
      DailyReportService.get(reportId),
      FinanceDossierService.get(dossierId),
      DailyReportApprovalService.getByReport(reportId).catch(() => null),
    ]);
    if (!rpt) { notify('Rapport introuvable', 'error'); navigate('/finance/' + dossierId); return; }
    setReport(rpt);
    setDossier(dos);
    setApproval(appr);
    const [ph, cs, ns, dl, dlvs, atts] = await Promise.all([
      DailyReportPhaseService.listByReport(reportId),
      DailyReportCardService.listByReport(reportId),
      DailyReportNoteService.listByReport(reportId),
      DailyReportDelayService.listByReport(reportId),
      DailyReportDeliveryService.listByReport(reportId),
      DailyReportAttachmentService.listByReport(reportId),
    ]);
    setPhases((ph || []).sort((a, b) => (a.phase_number || 0) - (b.phase_number || 0)));
    setCards(cs || []);
    setNotes(ns || []);
    setDelays(dl || []);
    setDeliveries(dlvs || []);
    setAttachments(atts || []);
    setLoading(false);
  };

  useEffect(() => {
    // Guard: skip if params look like unresolved route placeholders
    if (!reportId || !dossierId || reportId.startsWith(':') || dossierId.startsWith(':')) {
      navigate('/finance');
      return;
    }
    load();
  }, [reportId, dossierId]);

  const deletePhase = async (phase) => {
    await DailyReportPhaseService.delete(phase.id);
    notify('Phase supprimee', 'success');
    setConfirmDelPhase(null);
    load();
  };

  const handleViewPdf = async () => {
    // Toujours regénérer — ne jamais réutiliser un pdf_url périmé (PJ manquantes, modèle canonique)
    setPdfLoading(true);
    try {
      // Rechargement frais des livraisons avec .get(id) pour garantir pieces_jointes
      const freshDeliveries = await DailyReportDeliveryService.listByReport(report.id);
      console.log('[handleViewPdf] deliveries count:', freshDeliveries.length);
      freshDeliveries.forEach((d, i) => {
        console.log(`[handleViewPdf] delivery[${i}] fournisseur="${d.fournisseur}" pjs=${Array.isArray(d.pieces_jointes) ? d.pieces_jointes.length : 'NOT_ARRAY'}`);
      });
      const { exportDailyReportPDF, getDailyReportFilename } = await import('../../lib/pdf/pdfDailyReport');
      const pdf = await exportDailyReportPDF(report, { dossier, cards, phases, notes, delays, deliveries: freshDeliveries });
      const filename = getDailyReportFilename(report);
      const url = await savePDFToDatabase(pdf, filename, base44.entities.DailyReport, report.id, 'rapports', { noDownload: true });
      if (url) setPdfViewer({ url, item: { ...report, pdf_url: url } });
    } catch (e) {
      console.error('[handleViewPdf]', e);
    } finally {
      setPdfLoading(false);
    }
  };

  // ── Actions de validation ───────────────────────────────────
  const handleSubmitForApproval = async () => {
    if (!report) return;
    const user = await base44.auth.me();
    try {
      const appr = await DailyReportApprovalService.submitForApproval(report.id, user);
      setApproval(appr);
      notify('Rapport soumis pour validation', 'success');
      setShowSubmitConfirm(false);
    } catch (e) {
      notify('Erreur: ' + (e?.message || 'Erreur inconnue'), 'error');
    }
  };

  const handleApprove = async (comment) => {
    if (!approval) return;
    const user = await base44.auth.me();
    setApprovalLoading(true);
    try {
      await DailyReportApprovalService.approve(approval.id, user, comment);
      notify('Rapport approuvé', 'success');
      load();
    } catch (e) {
      notify('Erreur: ' + (e?.message || 'Erreur inconnue'), 'error');
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleReject = async (motif) => {
    if (!approval) return;
    const user = await base44.auth.me();
    setApprovalLoading(true);
    try {
      await DailyReportApprovalService.reject(approval.id, user, motif);
      notify('Rapport rejeté', 'success');
      load();
    } catch (e) {
      notify('Erreur: ' + (e?.message || 'Erreur inconnue'), 'error');
    } finally {
      setApprovalLoading(false);
    }
  };

  const [isSupervisor, setIsSupervisor] = useState(false);

  useEffect(() => {
    const checkSupervisor = async () => {
      try {
        const user = await base44.auth.me();
        const supervisor = await ApprovalHelpers.isSupervisor(user).catch(() => false);
        setIsSupervisor(supervisor);
      } catch (e) {
        setIsSupervisor(false);
      }
    };
    checkSupervisor();
  }, []);


  if (loading) return (
    <div className="flex items-center justify-center h-full">
      <p className="text-sm text-muted-foreground">Chargement...</p>
    </div>
  );

  if (!report) return null;

  const meteoInfo = WEATHER_OPTIONS.find(w => w.value === report.meteo);
  const totalHeuresCartes = cards.reduce((s, c) => s + (c.heures || 0), 0);
  const totalHeuresPhases = phases.reduce((s, p) => s + (p.total_hours_cached || 0), 0);

  const SECTIONS = [
    { id: 'phases',    label: 'Phases (' + phases.length + ')',          icon: Calendar },
    { id: 'presences', label: 'Presences (' + cards.length + ')',        icon: Users },
    { id: 'notes',     label: 'Notes (' + notes.length + ')',            icon: FileText },
    { id: 'retards',   label: 'Retards (' + delays.length + ')',         icon: AlertTriangle },
    { id: 'livraisons',label: 'Livraisons (' + deliveries.length + ')', icon: Truck },
    { id: 'pj',        label: 'Pièces jointes (' + attachments.length + ')', icon: Paperclip },
    ...(approval ? [{ id: 'validation', label: 'Validation', icon: CheckCircle }] : []),
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-background/80 backdrop-blur flex-shrink-0">
        <button type="button" onClick={() => navigate('/finance/' + dossierId)}
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base font-semibold text-foreground font-mono">{report.numero}</h1>
            <StatutPill statut={report.statut} />
            {meteoInfo && <span className="text-base" title={meteoInfo.label}>{meteoInfo.icon}</span>}
            {report.temperature != null && (
              <span className="text-xs text-muted-foreground">{report.temperature}°C</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {report.date_rapport
              ? new Date(report.date_rapport + 'T12:00:00').toLocaleDateString('fr-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
              : ''}
            {dossier ? ' — ' + (dossier.titre || dossier.nom || dossier.projet_nom || '') : ''}
          </p>
        </div>
        {/* KPIs rapides */}
        <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground">
          {totalHeuresCartes > 0 && (
            <span className="flex items-center gap-1"><Users className="w-3 h-3" />{totalHeuresCartes.toFixed(1)}h cartes</span>
          )}
          {totalHeuresPhases > 0 && (
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{totalHeuresPhases.toFixed(1)}h phases</span>
          )}
        </div>
        <button type="button" onClick={() => setShowEditReport(true)}
          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground transition-colors" title="Modifier le rapport">
          <Pencil className="w-4 h-4" />
        </button>
        {/* Bouton soumission */}
        {report.statut === 'brouillon' && (
          <button type="button" onClick={() => setShowSubmitConfirm(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
            <Send className="w-3.5 h-3.5" /> Soumettre
          </button>
        )}
        {/* Badge statut validation */}
        {approval && <ApprovalStatusBadge approval={approval} />}
      </div>

      {/* Description */}
      {report.description_generale && (
        <div className="px-6 py-3 bg-muted/20 border-b border-border text-sm text-muted-foreground">
          <span dangerouslySetInnerHTML={{__html: report.description_generale}} />
        </div>
      )}

      {/* Onglets sections */}
      <div className="flex border-b border-border bg-background/60 flex-shrink-0 px-6 overflow-x-auto">
        {SECTIONS.map(s => {
          const Icon = s.icon;
          return (
            <button key={s.id} type="button"
              onClick={() => setActiveSection(s.id)}
              className={'flex items-center gap-1.5 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ' +
                (activeSection === s.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground')}>
              <Icon className="w-3.5 h-3.5" />
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Contenu */}
      <div className="flex-1 overflow-y-auto p-6">

        {/* PHASES */}
        {activeSection === 'phases' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">Phases ({phases.length})</h3>
              <button type="button"
                onClick={() => { setEditPhase(null); setShowPhaseForm(true); }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90">
                <Plus className="w-3.5 h-3.5" /> Nouvelle phase
              </button>
            </div>
            {phases.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <Calendar className="w-10 h-10 text-muted-foreground/30 mx-auto" />
                <p className="text-sm text-muted-foreground">Aucune phase — commencez par en creer une</p>
              </div>
            ) : phases.map(p => (
              <PhaseCard key={p.id} phase={p}
                onEdit={() => { setEditPhase(p); setShowPhaseForm(true); }}
                onDelete={() => setConfirmDelPhase(p)} />
            ))}
          </div>
        )}

        {/* PRESENCES */}
        {activeSection === 'presences' && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground mb-3">
              Cartes de presence ({cards.length}) — {totalHeuresCartes.toFixed(1)}h total
            </h3>
            {cards.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Aucune carte de presence</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-muted/30">
                      <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Employe</th>
                      <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Code cout</th>
                      <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Type</th>
                      <th className="text-center px-3 py-2 font-semibold text-muted-foreground">Facturable</th>
                      <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Heures</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cards.map((c, i) => (
                      <tr key={c.id || i} className="border-t border-border/50 hover:bg-muted/20">
                        <td className="px-3 py-2 font-medium text-foreground">{c.nom_snapshot || c.nom_manuel || 'N/A'}</td>
                        <td className="px-3 py-2 text-muted-foreground">{c.code_cout || '—'}</td>
                        <td className="px-3 py-2 text-muted-foreground">{c.type_heure || '—'}</td>
                        <td className="px-3 py-2 text-center">
                          <span className={c.facturable ? 'text-green-600' : 'text-muted-foreground'}>
                            {c.facturable ? 'Oui' : 'Non'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-foreground">{(c.heures || 0).toFixed(1)}h</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-border bg-muted/20">
                      <td colSpan={4} className="px-3 py-2 text-xs font-semibold text-foreground">Total</td>
                      <td className="px-3 py-2 text-right text-xs font-bold text-primary">{totalHeuresCartes.toFixed(1)}h</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}

        {/* NOTES */}
        {activeSection === 'notes' && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground mb-3">Notes de chantier ({notes.length})</h3>
            {notes.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Aucune note</p>
            ) : notes.map((n, i) => (
              <div key={n.id || i} className="bg-card rounded-xl border border-border p-3 space-y-1">
                <div className="flex items-center gap-2">
                  {n.cree_par && <span className="text-xs font-medium text-foreground">{n.cree_par}</span>}
                  {n.complication && <span className="text-xs bg-orange-50 text-orange-600 px-2 py-0.5 rounded-full font-medium">Complication</span>}
                  {n.lieu && <span className="text-xs text-muted-foreground">{n.lieu}</span>}
                </div>
                {n.commentaires && <div className="text-sm text-foreground" dangerouslySetInnerHTML={{__html: n.commentaires}} />}
              </div>
            ))}
          </div>
        )}

        {/* RETARDS */}
        {activeSection === 'retards' && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground mb-3">Retards ({delays.length})</h3>
            {delays.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Aucun retard</p>
            ) : delays.map((d, i) => (
              <div key={d.id || i} className="bg-card rounded-xl border border-orange-200 p-3 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-orange-700">{d.type_retard || 'Retard'}</span>
                  {d.heure_debut && <span className="text-xs text-muted-foreground">{d.heure_debut} → {d.heure_fin || '?'}</span>}
                  {d.duree && <span className="text-xs bg-orange-50 text-orange-600 px-2 py-0.5 rounded-full">{d.duree}</span>}
                  {d.lieu && <span className="text-xs text-muted-foreground">{d.lieu}</span>}
                </div>
                {d.commentaires && <p className="text-sm text-foreground">{d.commentaires}</p>}
              </div>
            ))}
          </div>
        )}

        {/* LIVRAISONS */}
        {activeSection === 'livraisons' && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground mb-3">Livraisons ({deliveries.length})</h3>
            {deliveries.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Aucune livraison</p>
            ) : deliveries.map((d, i) => (
              <div key={d.id || i} className="bg-card rounded-xl border border-border p-3 space-y-1.5">
                {/* Ligne titre : fournisseur + bon de livraison */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-foreground">{d.fournisseur || '—'}</span>
                  {d.bon_livraison && (
                    <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded font-mono">
                      Bon #{d.bon_livraison}
                    </span>
                  )}
                </div>
                {/* Heure + contenu (champs canoniques séparés) */}
                {(d.heure || d.description) && (
                  <p className="text-xs text-muted-foreground">
                    {d.heure ? <span className="font-medium">{d.heure}</span> : null}
                    {d.heure && d.description ? ' — ' : ''}
                    {d.description || ''}
                  </p>
                )}
                {/* Quantité + unité */}
                {d.quantite && (
                  <p className="text-xs text-muted-foreground">
                    Qté: {d.quantite}{d.unite ? ' ' + d.unite : ''}
                  </p>
                )}
                {/* Commentaires rich text */}
                {d.commentaires && (
                  <div className="text-xs text-muted-foreground"
                    dangerouslySetInnerHTML={{__html: d.commentaires}} />
                )}
                {/* PJ de cette livraison */}
                {Array.isArray(d.pieces_jointes) && d.pieces_jointes.length > 0 && (
                  <div className="mt-1.5 pt-1.5 border-t border-border/40 space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Pièces jointes ({d.pieces_jointes.length})
                    </p>
                    {d.pieces_jointes.map((pj, pi) => {
                      const isImg = /\.(png|jpe?g|webp|gif|heic)$/i.test(pj.url || '');
                      return (
                        <div key={pi} className="space-y-1">
                          {isImg && (
                            <img src={pj.url} alt={pj.nom || 'image'}
                              className="max-h-32 rounded border border-border object-cover" />
                          )}
                          <a href={pj.url} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs text-primary hover:underline">
                            <span>-</span>
                            <span className="truncate">{pj.nom || 'Fichier'}</span>
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>


        {/* PIÈCES JOINTES */}
        {activeSection === 'pj' && (
          <AttachmentsSection
            reportId={reportId}
            attachments={attachments}
            onRefresh={load}
          />
        )}

        {/* VALIDATION */}
        {activeSection === 'validation' && approval && (
          <div className="space-y-4 max-w-2xl">
            {/* Actions superviseur */}
            {isSupervisor && approval.statut === 'en_attente' && (
              <div className="bg-card rounded-xl border border-border p-4 space-y-3">
                <h3 className="text-sm font-semibold text-foreground">Actions de validation</h3>
                <SupervisorActions
                  approval={approval}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  loading={approvalLoading}
                />
              </div>
            )}

            {/* Infos soumission */}
            <div className="bg-card rounded-xl border border-border p-4 space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Informations</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Soumis par</p>
                  <p className="text-foreground font-medium">{approval.soumis_par || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Le</p>
                  <p className="text-foreground">{approval.soumis_le ? new Date(approval.soumis_le).toLocaleString('fr-CA') : '—'}</p>
                </div>
                {approval.valide_par && (
                  <>
                    <div>
                      <p className="text-xs text-muted-foreground">Approuvé par</p>
                      <p className="text-foreground font-medium">{approval.valide_par}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Le</p>
                      <p className="text-foreground">{new Date(approval.valide_le).toLocaleString('fr-CA')}</p>
                    </div>
                  </>
                )}
                {approval.rejet_par && (
                  <>
                    <div>
                      <p className="text-xs text-muted-foreground">Rejeté par</p>
                      <p className="text-foreground font-medium">{approval.rejet_par}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Le</p>
                      <p className="text-foreground">{new Date(approval.rejet_le).toLocaleString('fr-CA')}</p>
                    </div>
                  </>
                )}
                {approval.motif_rejet && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Motif du rejet</p>
                    <p className="text-foreground text-sm italic">{approval.motif_rejet}</p>
                  </div>
                )}
                {approval.commentaire_validation && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Commentaire</p>
                    <p className="text-foreground text-sm italic">{approval.commentaire_validation}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Historique */}
            <ApprovalHistory approval={approval} />
          </div>
        )}

      {/* Modal edit rapport */}
      {showEditReport && (
        <DailyReportForm dossier={dossier} report={report}
          onClose={() => setShowEditReport(false)}
          onSaved={() => { setShowEditReport(false); load(); }} />
      )}

      {/* Modal phase */}
      {showPhaseForm && (
        <PhaseForm report={report} phase={editPhase} dossier={dossier}
          onClose={() => { setShowPhaseForm(false); setEditPhase(null); }}
          onSaved={() => { setShowPhaseForm(false); setEditPhase(null); load(); }} />
      )}

      {/* Confirm submission */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-card rounded-xl border border-border shadow-xl p-5 w-full max-w-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <Send className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Soumettre pour validation ?</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              Le rapport sera envoyé aux superviseurs (admin/gestionnaire) pour approbation.
              Vous ne pourrez plus le modifier tant qu'il n'est pas approuvé ou rejeté.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setShowSubmitConfirm(false)}
                className="flex-1 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors">
                Annuler
              </button>
              <button type="button" onClick={handleSubmitForApproval}
                className="flex-1 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm hover:bg-primary/90 transition-colors">
                Soumettre
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm suppression phase */}
      {confirmDelPhase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-card rounded-xl border border-border shadow-xl p-5 w-full max-w-sm space-y-4">
            <p className="text-sm font-medium text-foreground">
              Supprimer {formatPhaseNumber(confirmDelPhase.phase_number)} ?
            </p>
            <p className="text-xs text-muted-foreground">Les sous-traitants, livraisons et equipements seront aussi supprimes.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmDelPhase(null)}
                className="flex-1 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted">Annuler</button>
              <button type="button" onClick={() => deletePhase(confirmDelPhase)}
                className="flex-1 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm hover:bg-destructive/90">Supprimer</button>
            </div>
          </div>
        </div>
      )}
      {pdfViewer?.url && (
        <InAppPdfViewer url={pdfViewer.url} item={pdfViewer.item} onClose={() => setPdfViewer(null)} />
      )}
    </div>
  );
}