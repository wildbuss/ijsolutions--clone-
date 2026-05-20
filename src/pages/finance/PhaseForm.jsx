/**
 * PhaseForm.jsx — v2 complet
 * - Infos: Adresse DB + Notes RichTextEditor + Photos upload FileReader
 * - Sous-traitants: Entreprise→EntrepreneurResponsable DB + Travailleurs→AzureUser + Commentaires RichTextEditor
 * - Livraisons: RichTextEditor + pièces jointes upload
 * - Équipement: Nom→DB Equipement + Notes RichTextEditor
 * - Déchets: RichTextEditor + pièces jointes upload
 */
import { useState, useEffect, useRef } from 'react';
import {
  DailyReportPhaseService, PhaseDeliveryService, PhaseWasteService,
  PhaseEquipmentService, PhaseAttachmentService,
  SubcontractorEntryService, SubcontractorWorkerService,
  FinanceActivityService, FinanceRefService,
} from '../../lib/financeService';
import { base44 } from '@/api/base44Client';
import { WEATHER_OPTIONS, formatPhaseNumber } from '../../lib/financeConstants';
import { notify } from '../../lib/useNotifications';
import RichTextEditor from '../../components/shared/RichTextEditor';
import {
  X, Plus, Trash2, ChevronDown, ChevronUp, Save, Upload, Paperclip,
  Info, Users, Truck, Wrench, Recycle, UserPlus,
} from 'lucide-react';

const inp = 'w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition-colors';
const lbl = 'block text-xs font-medium text-muted-foreground mb-1';
const s = (v) => (v === null || v === undefined) ? '' : String(v);

// ── FileReader upload (base64, max 50MB) ─────────────────────
function uploadFileB64(file) {
  return new Promise((resolve, reject) => {
    if (file.size > 100 * 1024 * 1024) { reject(new Error('Fichier trop volumineux (max 100 MB)')); return; }
    const reader = new FileReader();
    reader.onload = e => resolve(e.target?.result || '');
    reader.onerror = () => reject(new Error('Erreur lecture fichier'));
    reader.readAsDataURL(file);
  });
}

// ── Mini uploader réutilisable ────────────────────────────────
function MiniUploader({ onAdd }) {
  const ref = useRef(null);
  const [uploading, setUploading] = useState(false);
  const handle = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFileB64(file);
      onAdd({ url, nom: file.name, type_fichier: file.type, _new: true });
      notify('Fichier ajouté ✓', 'success');
    } catch(err) { notify(err.message, 'error'); }
    finally { setUploading(false); if (ref.current) ref.current.value = ''; }
  };
  return (
    <div className="flex items-center gap-2 mt-1">
      <button type="button" onClick={() => ref.current?.click()} disabled={uploading}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-muted-foreground/40 text-xs text-muted-foreground hover:bg-muted disabled:opacity-50 transition-colors">
        <Upload className="w-3 h-3"/> {uploading ? 'Upload…' : 'Joindre un fichier'}
      </button>
      <input ref={ref} type="file" className="hidden" onChange={handle}
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.png,.jpg,.jpeg"/>
    </div>
  );
}

// ── Liste pièces jointes ──────────────────────────────────────
function AttList({ atts, onRemove }) {
  if (!atts.length) return null;
  return (
    <div className="space-y-1 mt-1">
      {atts.map((a, i) => (
        <div key={i} className="flex items-center gap-2 px-2 py-1 rounded-lg border border-border bg-muted/20 group text-xs">
          <Paperclip className="w-3 h-3 text-muted-foreground flex-shrink-0"/>
          {a.url?.startsWith('data:image') && <img src={a.url} alt={a.nom} className="h-6 w-6 object-cover rounded flex-shrink-0"/>}
          <span className="flex-1 truncate text-foreground">{a.nom || 'Fichier'}</span>
          <button type="button" onClick={() => onRemove(i)} className="opacity-0 group-hover:opacity-100 hover:text-destructive transition-all">
            <Trash2 className="w-3 h-3"/>
          </button>
        </div>
      ))}
    </div>
  );
}

// ── Section collapsible ───────────────────────────────────────
function Sec({ title, icon: Icon, color = 'text-primary', count, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <button type="button" onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/30 transition-colors">
        <div className="flex items-center gap-2">
          {Icon && <Icon className={'w-4 h-4 flex-shrink-0 ' + color}/>}
          <span className="text-sm font-semibold text-foreground">{title}</span>
          {count > 0 && <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">{count}</span>}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground"/> : <ChevronDown className="w-4 h-4 text-muted-foreground"/>}
      </button>
      {open && <div className="px-4 pb-4 pt-1 space-y-3">{children}</div>}
    </div>
  );
}

// ── Multi-select phases ───────────────────────────────────────
function PhaseCatalogSelect({ selected, onChange, options }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const toggle = (val) => onChange(selected.includes(val) ? selected.filter(v => v !== val) : [...selected, val]);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(o => !o)}
        className={inp + ' text-left flex items-center justify-between'}>
        <span className={selected.length === 0 ? 'text-muted-foreground' : ''}>
          {selected.length === 0 ? '— Choisir phases —' : selected.join(', ')}
        </span>
        <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0"/>
      </button>
      {open && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-xl max-h-48 overflow-y-auto">
          {options.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">Aucune phase — ajoutez via Paramètres</p>}
          {options.map(o => (
            <button type="button" key={o} onMouseDown={e => { e.preventDefault(); toggle(o); }}
              className={'w-full text-left px-3 py-2 text-sm hover:bg-muted/50 flex items-center gap-2 ' +
                (selected.includes(o) ? 'bg-primary/5 text-primary font-medium' : '')}>
              <span className={'w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center ' +
                (selected.includes(o) ? 'bg-primary border-primary' : 'border-input')}>
                {selected.includes(o) && <span className="text-white text-[8px] font-bold">✓</span>}
              </span>
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── ComboBox avec DB lookup ───────────────────────────────────
function DbCombo({ value, onChange, options, placeholder, getLabel }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const filtered = (options || []).filter(o => (getLabel(o)||'').toLowerCase().includes((value||'').toLowerCase()));
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <input type="text" value={value||''} onChange={e => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)} placeholder={placeholder} className={inp}/>
      {open && filtered.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-40 overflow-y-auto">
          {filtered.map((o, i) => (
            <button key={i} type="button" onMouseDown={e => { e.preventDefault(); onChange(getLabel(o)); setOpen(false); }}
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted">
              {getLabel(o)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Ligne sous-traitant ───────────────────────────────────────
function SubcontractorRow({ entry, idx, activities, azureUsers, entrepreneurs, onUpdate, onRemove }) {
  const totalH = (entry.workers || []).reduce((s, w) => s + (parseFloat(w.heures) || 0), 0);
  const toggleWorker = (userId, userName) => {
    const existing = (entry.workers || []).find(w => w.user_id === userId);
    if (existing) onUpdate({ ...entry, workers: entry.workers.filter(w => w.user_id !== userId) });
    else onUpdate({ ...entry, workers: [...(entry.workers || []), { user_id: userId, nom: userName, heures: '' }] });
  };
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Sous-traitant #{idx + 1}</span>
        <button type="button" onClick={onRemove} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
          <Trash2 className="w-3.5 h-3.5"/>
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className={lbl}>Entreprise concernée *</label>
          <DbCombo value={entry.entreprise||''} onChange={v => onUpdate({...entry, entreprise:v})}
            options={entrepreneurs} placeholder="Nom de l&apos;entreprise"
            getLabel={e => e.entreprise || e.nom || ''}/>
        </div>
        <div>
          <label className={lbl}>Activité liée * <span className="text-orange-500">(obligatoire)</span></label>
          <select value={entry.finance_activity_id||''}
            onChange={e => {
              const act = activities.find(a => a.id === e.target.value);
              onUpdate({...entry, finance_activity_id: e.target.value,
                activite_nom: act ? (act.nom || act.nom_snapshot || '') : ''});
            }}
            className={inp + (!entry.finance_activity_id ? ' border-orange-300' : '')}>
            <option value="">— Sélectionner —</option>
            {activities.map(a => (
              <option key={a.id} value={a.id}>
                {a.nom || a.nom_snapshot || a.id} ({parseFloat(a.heures_restantes_cache)||parseFloat(a.max_heures)||0}h restantes)
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className={lbl}>Travailleurs</label>
        <div className="flex flex-wrap gap-1.5 p-2 border border-input rounded-lg bg-background min-h-[36px]">
          {(entry.workers || []).map(w => (
            <span key={w.user_id} className="flex items-center gap-1 bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full">
              {w.nom}
              <button type="button" onClick={() => toggleWorker(w.user_id, w.nom)} className="hover:text-destructive">×</button>
            </span>
          ))}
          <select onChange={e => {
            const u = azureUsers.find(x => x.id === e.target.value);
            if (u) toggleWorker(u.id, u.full_name || u.email);
            e.target.value = '';
          }} className="text-xs bg-transparent border-none outline-none text-muted-foreground cursor-pointer">
            <option value="">+ Ajouter travailleur</option>
            {azureUsers.filter(u => !(entry.workers||[]).find(w => w.user_id === u.id))
              .map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
          </select>
        </div>
      </div>
      {(entry.workers||[]).length > 0 && (
        <div className="space-y-1.5">
          <label className={lbl}>Heures par personne</label>
          {(entry.workers||[]).map(w => (
            <div key={w.user_id} className="flex items-center gap-2">
              <span className="text-xs text-foreground flex-1 truncate">{w.nom}</span>
              <input type="number" min="0" step="0.5" value={w.heures||''}
                onChange={e => onUpdate({...entry, workers: entry.workers.map(x => x.user_id===w.user_id?{...x,heures:e.target.value}:x)})}
                className="w-20 px-2 py-1 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-primary/40"/>
              <span className="text-xs text-muted-foreground">h</span>
            </div>
          ))}
          <p className="text-xs font-semibold text-foreground text-right">Total : {totalH.toFixed(1)}h</p>
        </div>
      )}
      <div>
        <label className={lbl}>Commentaires</label>
        <RichTextEditor value={entry.commentaires||''} onChange={v => onUpdate({...entry, commentaires:v})}
          placeholder="Description du travail effectué…" minHeight="80px"/>
      </div>
    </div>
  );
}

// ── Ligne livraison avec RTE + PJ ─────────────────────────────
function DeliveryRow({ delivery, onChange, onRemove }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Livraison</span>
        <button type="button" onClick={onRemove} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
          <Trash2 className="w-3.5 h-3.5"/>
        </button>
      </div>
      <div>
        <label className={lbl}>Description</label>
        <RichTextEditor value={delivery.description||''} onChange={v => onChange({...delivery, description:v})}
          placeholder="Description de la livraison…" minHeight="70px"/>
      </div>
      <div>
        <label className={lbl}>Pièces jointes</label>
        <AttList atts={delivery.atts||[]} onRemove={i => onChange({...delivery, atts:(delivery.atts||[]).filter((_,idx)=>idx!==i)})}/>
        <MiniUploader onAdd={a => onChange({...delivery, atts:[...(delivery.atts||[]), a]})}/>
      </div>
    </div>
  );
}

// ── Ligne déchet avec RTE + PJ ────────────────────────────────
function WasteRow({ waste, onChange, onRemove }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Déchet</span>
        <button type="button" onClick={onRemove} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
          <Trash2 className="w-3.5 h-3.5"/>
        </button>
      </div>
      <div>
        <label className={lbl}>Description</label>
        <RichTextEditor value={waste.description||''} onChange={v => onChange({...waste, description:v})}
          placeholder="Type et description du déchet…" minHeight="70px"/>
      </div>
      <div>
        <label className={lbl}>Pièces jointes</label>
        <AttList atts={waste.atts||[]} onRemove={i => onChange({...waste, atts:(waste.atts||[]).filter((_,idx)=>idx!==i)})}/>
        <MiniUploader onAdd={a => onChange({...waste, atts:[...(waste.atts||[]), a]})}/>
      </div>
    </div>
  );
}

// ── Ligne équipement avec Notes RTE + lié DB ──────────────────
function EquipmentRow({ eq, onChange, onRemove, equipementOptions }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Équipement</span>
        <button type="button" onClick={onRemove} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
          <Trash2 className="w-3.5 h-3.5"/>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={lbl}>Nom / Description *</label>
          <DbCombo value={eq.nom||''} onChange={v => onChange({...eq, nom:v})}
            options={equipementOptions} placeholder="Ex: Grue mobile, nacelle…"
            getLabel={e => e.nom || ''}/>
        </div>
        <div>
          <label className={lbl}>Quantité</label>
          <input type="number" min="1" value={eq.quantite||1} onChange={e => onChange({...eq, quantite:e.target.value})} className={inp}/>
        </div>
        <div>
          <label className={lbl}>Unité</label>
          <select value={eq.unite||'unite'} onChange={e => onChange({...eq, unite:e.target.value})} className={inp}>
            {['unite','heure','jour','semaine','mois'].map(u => <option key={u} value={u}>{u.charAt(0).toUpperCase()+u.slice(1)}</option>)}
          </select>
        </div>
        <div>
          <label className={lbl}>Statut</label>
          <select value={eq.statut||'utilise'} onChange={e => onChange({...eq, statut:e.target.value})} className={inp}>
            {[['utilise','Utilisé'],['en_attente','En attente'],['retourne','Retourné'],['defectueux','Défectueux']].map(([v,l]) =>
              <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className={lbl}>Notes</label>
        <RichTextEditor value={eq.notes||''} onChange={v => onChange({...eq, notes:v})}
          placeholder="Notes sur l&apos;équipement…" minHeight="70px"/>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
export default function PhaseForm({ report, dossier, phase = null, onClose, onSaved }) {
  const isEdit = Boolean(phase?.id);
  const [phaseDate, setPhaseDate] = useState(phase?.date_phase || phase?.date_rapport || '');
  const [meteo,     setMeteo]     = useState(phase?.meteo || '');
  const [selectedPhases, setSelectedPhases] = useState(phase?.phases_tags || []);
  const [adresse,   setAdresse]   = useState(phase?.adresse || '');
  const [notes,     setNotes]     = useState(phase?.notes || '');
  const [phaseCatalog, setPhaseCatalog] = useState([]);
  const [lieux,     setLieux]     = useState([]);

  const [subcontractors, setSubs] = useState([]);
  const [activities,  setActivities]  = useState([]);
  const [azureUsers,  setAzureUsers]  = useState([]);
  const [entrepreneurs, setEntrepreneurs] = useState([]);
  const [equipementOptions, setEquipementOptions] = useState([]);

  const [deliveries, setDeliveries] = useState([]);
  const [equipment,  setEquipment]  = useState([]);
  const [wastes,     setWastes]     = useState([]);
  const [phaseAtts,  setPhaseAtts]  = useState([]);

  const [saving,  setSaving]  = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [users, acts, cats, lx, entrs, eqDB] = await Promise.all([
          FinanceRefService.getAzureUsers(),
          FinanceActivityService.listByDossier(dossier.id),
          FinanceRefService.getPhaseCatalog ? FinanceRefService.getPhaseCatalog() : Promise.resolve([]),
          base44.entities.Lieu.list('nom', 500).catch(() => []),
          base44.entities.EntrepreneurResponsable.filter({ actif: true }).catch(() => []),
          base44.entities.Equipement.filter({}).catch(() => []),
        ]);
        setAzureUsers((users||[]).filter(u => u.email));
        setActivities(acts||[]);
        setPhaseCatalog((cats||[]).map(c => c.valeur||c.nom||c));
        setLieux((lx||[]).filter(l => l.nom));
        setEntrepreneurs(entrs||[]);
        setEquipementOptions(eqDB||[]);

        if (isEdit && phase?.id) {
          const [subs, dlvs, eqs, wst, atts] = await Promise.all([
            SubcontractorEntryService.listByPhase(phase.id),
            PhaseDeliveryService.listByPhase(phase.id),
            PhaseEquipmentService.listByPhase(phase.id),
            PhaseWasteService.listByPhase(phase.id),
            PhaseAttachmentService.listByPhase(phase.id),
          ]);
          const subsWithWorkers = await Promise.all((subs||[]).map(async sub => {
            const workers = await SubcontractorWorkerService.listByEntry(sub.id);
            return {...sub, workers:(workers||[]).map(w=>({user_id:w.azure_user_id, nom:w.nom_snapshot||w.azure_user_id, heures:w.heures}))};
          }));
          setSubs(subsWithWorkers);
          setDeliveries((dlvs||[]).map(d => ({ description: d.description||'', atts:[] })));
          setEquipment(eqs||[]);
          setWastes((wst||[]).map(w => ({ description: w.description||w.type_dechet||'', atts:[] })));
          setPhaseAtts(atts||[]);
        }
      } catch(e) { console.error('[PhaseForm load]', e); }
      finally { setLoading(false); }
    };
    load();
  }, [phase?.id, dossier.id, isEdit]);

  const addSub = () => setSubs(p => [...p, {_new:true, entreprise:'', finance_activity_id:'', activite_nom:'', commentaires:'', workers:[]}]);
  const updateSub = (i, d) => setSubs(p => p.map((x,idx) => idx===i ? d : x));
  const removeSub = (i) => setSubs(p => p.filter((_,idx) => idx!==i));

  const handleSave = async () => {
    if (!phaseDate) { notify('La date est requise', 'error'); return; }
    const missingSub = subcontractors.find(s => !s.finance_activity_id);
    if (missingSub) { notify('Chaque sous-traitant doit avoir une activité liée', 'error'); return; }
    setSaving(true);
    try {
      let phase_number = phase?.phase_number || 1;
      if (!isEdit) {
        const existing = await DailyReportPhaseService.listByReport(report.id);
        const maxN = (existing||[]).reduce((m,p) => Math.max(m, p.phase_number||0), 0);
        phase_number = maxN + 1;
      }

      const payload = {
        report_id:     s(report.id),
        dossier_id:    s(dossier.id),
        phase_number:  String(phase_number),
        date_phase:    s(phaseDate),
        meteo:         s(meteo),
        phases_tags:   selectedPhases,
        adresse:       s(adresse),
        notes:         s(notes),
        statut:        'actif',
        avancement_pct:'0',
      };

      let saved;
      if (isEdit) {
        saved = await DailyReportPhaseService.update(phase.id, payload);
        saved = saved || {...phase, ...payload};
      } else {
        saved = await DailyReportPhaseService.create(payload);
      }
      if (!saved) { notify('Erreur — phase non sauvegardée', 'error'); setSaving(false); return; }
      const pId = saved.id || phase?.id;

      // Sous-traitants
      if (isEdit) {
        const ex = await SubcontractorEntryService.listByPhase(pId);
        await Promise.all((ex||[]).map(async e => {
          const ws = await SubcontractorWorkerService.listByEntry(e.id);
          await Promise.all((ws||[]).map(w => SubcontractorWorkerService.delete(w.id)));
          await SubcontractorEntryService.delete(e.id);
        }));
      }
      await Promise.all(subcontractors.map(async sub => {
        const totalH = (sub.workers||[]).reduce((sum,w) => sum+(parseFloat(w.heures)||0), 0);
        const entry = await SubcontractorEntryService.create({
          phase_id: s(pId), dossier_id: s(dossier.id),
          entreprise: s(sub.entreprise),
          finance_activity_id: s(sub.finance_activity_id)||null,
          activite_nom: s(sub.activite_nom),
          commentaires: s(sub.commentaires),
          total_hours_cached: String(totalH),
        });
        if (entry?.id) {
          await Promise.all((sub.workers||[]).map(w =>
            SubcontractorWorkerService.create({
              phase_id: s(pId), entry_id: s(entry.id),
              azure_user_id: s(w.user_id),
              nom_snapshot: s(w.nom),
              heures: s(w.heures||0),
            })
          ));
        }
      }));

      // Recalcul cascade heures
      const actIds = [...new Set(subcontractors.filter(s=>s.finance_activity_id).map(s=>s.finance_activity_id))];
      if (actIds.length > 0) {
        const results = await Promise.all(actIds.map(aid => FinanceActivityService.recalcHeures(aid)));
        results.forEach(r => {
          if (r && r.used > r.max && r.max > 0)
            notify('Attention : heures dépassées de '+(r.used-r.max).toFixed(1)+'h', 'error');
        });
      }

      // Livraisons
      if (isEdit) { const ex=await PhaseDeliveryService.listByPhase(pId); await Promise.all((ex||[]).map(d=>PhaseDeliveryService.delete(d.id))); }
      await Promise.all(deliveries.filter(d=>d.description?.trim()||d.atts?.length).map((d,i) =>
        PhaseDeliveryService.create({phase_id:s(pId), dossier_id:s(dossier.id), description:s(d.description), sort_order:String(i)})
      ));

      // Équipement
      if (isEdit) { const ex=await PhaseEquipmentService.listByPhase(pId); await Promise.all((ex||[]).map(e=>PhaseEquipmentService.delete(e.id))); }
      await Promise.all(equipment.filter(e=>e.nom?.trim()).map(e =>
        PhaseEquipmentService.create({
          phase_id:s(pId), dossier_id:s(dossier.id),
          nom:s(e.nom), type_equipement:s(e.unite||'unite'),
          nombre:s(e.quantite||1), heures:'0',
          operateur:'', commentaires:s(e.notes||''),
        })
      ));

      // Déchets
      if (isEdit) { const ex=await PhaseWasteService.listByPhase(pId); await Promise.all((ex||[]).map(w=>PhaseWasteService.delete(w.id))); }
      await Promise.all(wastes.filter(w=>w.description?.trim()).map((w,i) =>
        PhaseWasteService.create({
          phase_id:s(pId), dossier_id:s(dossier.id),
          type_dechet:s(w.description),
          quantite:'1', unite:'unité', destination:'', commentaires:'',
        })
      ));

      // Photos générales (phase attachments)
      const newAtts = phaseAtts.filter(a => a._new);
      await Promise.all(newAtts.map(a =>
        PhaseAttachmentService.create({phase_id:s(pId), dossier_id:s(dossier.id), url:s(a.url), nom:s(a.nom), type_fichier:s(a.type_fichier||''), description:''})
      ));

      notify(isEdit ? 'Phase mise à jour' : (formatPhaseNumber(phase_number)+' créée'), 'success');
      onSaved(saved);
    } catch(err) {
      console.error('[PhaseForm save]', err);
      notify('Erreur: '+(err?.message||String(err)), 'error');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-card w-full sm:max-w-2xl sm:rounded-2xl border border-border shadow-2xl flex flex-col max-h-screen sm:max-h-[96vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              {isEdit ? 'Modifier '+formatPhaseNumber(phase?.phase_number) : 'Nouvelle phase'}
            </h2>
            <p className="text-xs text-muted-foreground">{report?.numero} — {dossier?.projet_nom||dossier?.azure_project_name}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"><X className="w-4 h-4"/></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">

          {/* S1 — Infos générales */}
          <Sec title="Informations générales" icon={Info}>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Date *</label>
                <input type="date" value={phaseDate} onChange={e=>setPhaseDate(e.target.value)} className={inp}/>
              </div>
              <div>
                <label className={lbl}>Météo</label>
                <select value={meteo} onChange={e=>setMeteo(e.target.value)} className={inp}>
                  <option value="">— Choisir —</option>
                  {WEATHER_OPTIONS.map(w=><option key={w.value} value={w.value}>{w.icon} {w.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className={lbl}>Phase(s)</label>
              <PhaseCatalogSelect selected={selectedPhases} onChange={setSelectedPhases} options={phaseCatalog}/>
            </div>
            <div>
              <label className={lbl}>Adresse</label>
              <DbCombo value={adresse} onChange={setAdresse}
                options={lieux} placeholder="Ex: 114 Chemin Senneville…"
                getLabel={l => l.nom || l.adresse || ''}/>
            </div>
            <div>
              <label className={lbl}>Notes</label>
              <RichTextEditor value={notes} onChange={setNotes}
                placeholder="Observations, détails…" minHeight="100px"/>
            </div>
            <div>
              <label className={lbl}>Photos générales</label>
              <AttList atts={phaseAtts} onRemove={i => {
                const a = phaseAtts[i];
                if (a?.id) PhaseAttachmentService.delete(a.id).catch(()=>{});
                setPhaseAtts(p => p.filter((_,idx)=>idx!==i));
              }}/>
              <MiniUploader onAdd={a => setPhaseAtts(p=>[...p,a])}/>
            </div>
          </Sec>

          {/* S2 — Sous-traitants */}
          <Sec title="Sous-traitants" icon={Users} color="text-blue-600" count={subcontractors.length} defaultOpen={false}>
            {loading ? <p className="text-sm text-muted-foreground text-center py-4">Chargement…</p> : (<>
              {activities.length === 0 && (
                <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg text-xs text-orange-700">
                  Aucune activité Main d&apos;oeuvre dans ce dossier — créez-en une d&apos;abord.
                </div>
              )}
              <button type="button" onClick={addSub}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100 border border-blue-200">
                <UserPlus className="w-3.5 h-3.5"/> Ajouter sous-traitant
              </button>
              {subcontractors.map((sub, i) => (
                <SubcontractorRow key={i} entry={sub} idx={i}
                  activities={activities} azureUsers={azureUsers} entrepreneurs={entrepreneurs}
                  onUpdate={d=>updateSub(i,d)} onRemove={()=>removeSub(i)}/>
              ))}
              {subcontractors.length > 0 && (
                <p className="text-xs text-muted-foreground text-right">
                  Total heures : {subcontractors.reduce((s,c)=>s+(c.workers||[]).reduce((ss,w)=>ss+(parseFloat(w.heures)||0),0),0).toFixed(1)}h
                </p>
              )}
            </>)}
          </Sec>

          {/* S3 — Livraisons */}
          <Sec title={'Livraisons ('+deliveries.length+')'} icon={Truck} color="text-purple-600" defaultOpen={false}>
            <button type="button" onClick={()=>setDeliveries(p=>[...p,{description:'',atts:[]}])}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 text-purple-700 text-xs font-medium hover:bg-purple-100 border border-purple-200">
              <Plus className="w-3.5 h-3.5"/> Ajouter une livraison
            </button>
            {deliveries.map((d,i)=>(
              <DeliveryRow key={i} delivery={d}
                onChange={v=>setDeliveries(p=>p.map((x,idx)=>idx===i?v:x))}
                onRemove={()=>setDeliveries(p=>p.filter((_,idx)=>idx!==i))}/>
            ))}
          </Sec>

          {/* S4 — Équipement */}
          <Sec title={'Équipement ('+equipment.length+')'} icon={Wrench} color="text-amber-600" defaultOpen={false}>
            <button type="button" onClick={()=>setEquipment(p=>[...p,{_new:true,nom:'',quantite:'1',unite:'unite',statut:'utilise',notes:''}])}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 text-xs font-medium hover:bg-amber-100 border border-amber-200">
              <Plus className="w-3.5 h-3.5"/> Ajouter équipement
            </button>
            {equipment.map((eq,i)=>(
              <EquipmentRow key={i} eq={eq} equipementOptions={equipementOptions}
                onChange={d=>setEquipment(p=>p.map((x,idx)=>idx===i?d:x))}
                onRemove={()=>setEquipment(p=>p.filter((_,idx)=>idx!==i))}/>
            ))}
          </Sec>

          {/* S5 — Déchets */}
          <Sec title={'Déchets ('+wastes.length+')'} icon={Recycle} color="text-green-600" defaultOpen={false}>
            <button type="button" onClick={()=>setWastes(p=>[...p,{description:'',atts:[]}])}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-50 text-green-700 text-xs font-medium hover:bg-green-100 border border-green-200">
              <Plus className="w-3.5 h-3.5"/> Ajouter un déchet
            </button>
            {wastes.map((w,i)=>(
              <WasteRow key={i} waste={w}
                onChange={v=>setWastes(p=>p.map((x,idx)=>idx===i?v:x))}
                onRemove={()=>setWastes(p=>p.filter((_,idx)=>idx!==i))}/>
            ))}
          </Sec>

        </div>

        <div className="flex gap-3 px-5 py-4 border-t border-border flex-shrink-0 bg-card">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors">
            Annuler
          </button>
          <button type="button" onClick={handleSave} disabled={saving}
            className="flex-[2] px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2">
            {saving
              ? <><span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"/>Sauvegarde…</>
              : <><Save className="w-4 h-4"/>{isEdit ? 'Mettre à jour' : 'Créer la phase'}</>}
          </button>
        </div>
      </div>
    </div>
  );
}
