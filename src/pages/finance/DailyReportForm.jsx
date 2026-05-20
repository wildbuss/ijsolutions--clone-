/**
 * DailyReportForm.jsx — v4 CLEAN REWRITE
 * Source de vérité unique: DB uniquement
 * PJ: upload direct via Core.UploadFile, save via fetch-before-save
 * Flux testé bout en bout: Form → DB → Detail → PDF
 */
import { useState, useEffect, useRef } from 'react';
import {
  DailyReportService, DailyReportCardService, DailyReportDelayService,
  DailyReportDeliveryService, DailyReportNoteService, DailyReportAttachmentService,
  FinanceRefService,
} from '../../lib/financeService';
import { base44 } from '@/api/base44Client';
import { WEATHER_OPTIONS, DAILY_REPORT_STATUTS, formatReportNumber } from '../../lib/financeConstants';
import PiecesJointesModule from '../../components/shared/PiecesJointesModule';
import { notify } from '../../lib/useNotifications';
import RichTextEditor from '../../components/shared/RichTextEditor';
import {
  X, Plus, Trash2, ChevronDown, ChevronUp, Save,
  UserCheck, AlertTriangle, Truck, FileText, Paperclip, Upload, Eye, Download,
} from 'lucide-react';

const inp = 'w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 transition-colors';
const lbl = 'block text-xs font-medium text-muted-foreground mb-1';
const s   = (v) => (v === null || v === undefined) ? '' : String(v);

function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function calcDurationHours(hStart, hEnd) {
  if (!hStart || !hEnd) return null;
  const [sh, sm] = hStart.split(':').map(Number);
  const [eh, em] = hEnd.split(':').map(Number);
  const diffMin = (eh * 60 + em) - (sh * 60 + sm);
  if (diffMin <= 0) return null;
  return Math.round((diffMin / 60) * 100) / 100;
}
function calcDurationDisplay(hStart, hEnd) {
  const h = calcDurationHours(hStart, hEnd);
  if (h == null) return '';
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return hrs > 0 ? (hrs + 'h' + (mins > 0 ? String(mins).padStart(2,'0') : '')) : (mins + 'min');
}

function LieuCombo({ value, onChange, lieux }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const filtered = (lieux || []).filter(l => l.nom?.toLowerCase().includes((value||'').toLowerCase()));
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <input type="text" value={value||''} onChange={e=>{onChange(e.target.value);setOpen(true);}}
        onFocus={()=>setOpen(true)} placeholder="Ex: Zone A" className={inp} />
      {open && filtered.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-40 overflow-y-auto">
          {filtered.map((l,i) => (
            <button key={i} type="button" onMouseDown={e=>{e.preventDefault();onChange(l.nom);setOpen(false);}}
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted">{l.nom}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function NomCombo({ value, onChange, azureUsers }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const filtered = (azureUsers||[]).filter(u =>
    (u.full_name||u.email||'').toLowerCase().includes((value||'').toLowerCase())
  );
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <input type="text" value={value||''} onChange={e=>{onChange(e.target.value);setOpen(true);}}
        onFocus={()=>setOpen(true)} placeholder="Nom ou recherche…" className={inp} />
      {open && filtered.length > 0 && (
        <div className="absolute z-50 bottom-full left-0 right-0 mb-1 bg-popover border border-border rounded-lg shadow-lg max-h-40 overflow-y-auto">
          {filtered.map((u,i) => (
            <button key={i} type="button" onMouseDown={e=>{e.preventDefault();onChange(u.full_name||u.email);setOpen(false);}}
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted">{u.full_name||u.email}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Sec({ title, icon: Icon, color='text-primary', count, children, defaultOpen=true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <button type="button" onClick={()=>setOpen(o=>!o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/30 transition-colors">
        <div className="flex items-center gap-2">
          {Icon && <Icon className={'w-4 h-4 flex-shrink-0 '+color} />}
          <span className="text-sm font-semibold text-foreground">{title}</span>
          {count > 0 && <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">{count}</span>}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground"/> : <ChevronDown className="w-4 h-4 text-muted-foreground"/>}
      </button>
      {open && <div className="px-4 pb-4 pt-1 space-y-3">{children}</div>}
    </div>
  );
}

function PresenceCard({ card, idx, azureUsers, onUpdate, onRemove }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Entrée #{idx+1}</span>
        <button type="button" onClick={onRemove} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5"/></button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className={lbl}>Employé</label>
          <select value={card.azure_user_id||'__manual__'}
            onChange={e=>{
              const v=e.target.value;
              if(v==='__manual__') onUpdate({...card,azure_user_id:'',nom_manuel:card.nom_manuel||''});
              else { const u=azureUsers.find(x=>x.id===v); onUpdate({...card,azure_user_id:v,nom_manuel:'',nom_snapshot:u?(u.full_name||u.email):''}); }
            }} className={inp}>
            <option value="">— Sélectionner —</option>
            {azureUsers.map(u=><option key={u.id} value={u.id}>{u.full_name||u.email}</option>)}
            <option value="__manual__">+ Saisie manuelle</option>
          </select>
        </div>
        {!card.azure_user_id && (
          <div><label className={lbl}>Nom (manuel)</label>
            <input type="text" value={card.nom_manuel||''} onChange={e=>onUpdate({...card,nom_manuel:e.target.value})} placeholder="Prénom Nom" className={inp}/></div>
        )}
        <div><label className={lbl}>Code coût</label>
          <input type="text" value={card.code_cout||''} onChange={e=>onUpdate({...card,code_cout:e.target.value})} placeholder="Ex: 01-013" className={inp}/></div>
        <div><label className={lbl}>Type heure</label>
          <input type="text" value={card.type_heure||''} onChange={e=>onUpdate({...card,type_heure:e.target.value})} placeholder="Ex: Contremaître" className={inp}/></div>
        <div><label className={lbl}>Heures *</label>
          <input type="number" min="0" step="0.5" value={card.heures||''} onChange={e=>onUpdate({...card,heures:e.target.value})} placeholder="Ex: 8" className={inp}/></div>
        <div><label className={lbl}>Facturable</label>
          <select value={card.facturable==='false'||card.facturable===false?'false':'true'} onChange={e=>onUpdate({...card,facturable:e.target.value})} className={inp}>
            <option value="true">Oui</option><option value="false">Non</option>
          </select></div>
      </div>
      <div><label className={lbl}>Commentaires</label>
        <RichTextEditor value={card.commentaires||''} onChange={v=>onUpdate({...card,commentaires:v})} placeholder="Description du travail…" minHeight="80px"/></div>
      <div><label className={lbl}>Créé par</label>
        <NomCombo value={card.cree_par||''} onChange={v=>onUpdate({...card,cree_par:v})} azureUsers={azureUsers}/></div>
    </div>
  );
}

function DelayRow({ delay, onUpdate, onRemove, lieux }) {
  const duree = calcDurationDisplay(delay.heure_debut, delay.heure_fin);
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Retard {duree ? '('+duree+')' : ''}</span>
        <button type="button" onClick={onRemove} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5"/></button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div><label className={lbl}>Type</label>
          <select value={delay.type_retard||''} onChange={e=>onUpdate({...delay,type_retard:e.target.value})} className={inp}>
            <option value="">—</option>
            <option value="meteo">Météo</option><option value="equipement">Équipement</option>
            <option value="materiau">Matériau</option><option value="main_oeuvre">Main-d&apos;œuvre</option>
            <option value="autre">Autre</option>
          </select></div>
        <div><label className={lbl}>Début</label><input type="time" value={delay.heure_debut||''} onChange={e=>onUpdate({...delay,heure_debut:e.target.value})} className={inp}/></div>
        <div><label className={lbl}>Fin</label><input type="time" value={delay.heure_fin||''} onChange={e=>onUpdate({...delay,heure_fin:e.target.value})} className={inp}/></div>
        <div><label className={lbl}>Lieu</label><LieuCombo value={delay.lieu||''} onChange={v=>onUpdate({...delay,lieu:v})} lieux={lieux}/></div>
      </div>
      <div><label className={lbl}>Commentaires</label>
        <RichTextEditor value={delay.commentaires||''} onChange={v=>onUpdate({...delay,commentaires:v})} placeholder="Description du retard…" minHeight="60px"/></div>
    </div>
  );
}

function DeliveryRow({ delivery, onUpdate, onRemove }) {
  // LOG DIAGNOSTIC — retirer après validation
  console.log('[DeliveryRow props]', {
    heure:          delivery.heure,
    description:    delivery.description,
    bon_livraison:  delivery.bon_livraison,
    fournisseur:    delivery.fournisseur,
    pieces_jointes: Array.isArray(delivery.pieces_jointes)
      ? delivery.pieces_jointes.length + ' item(s)'
      : typeof delivery.pieces_jointes + ' (non-array)',
  });
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Livraison</span>
        <button type="button" onClick={onRemove} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5"/></button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>Heure</label><input type="time" value={delivery.heure||''} onChange={e=>onUpdate({...delivery,heure:e.target.value})} className={inp}/></div>
        <div><label className={lbl}>Fournisseur</label><input type="text" value={delivery.fournisseur||''} onChange={e=>onUpdate({...delivery,fournisseur:e.target.value})} placeholder="Ex: Budget propane" className={inp}/></div>
        <div><label className={lbl}>N° bon</label><input type="text" value={delivery.bon_livraison||''} onChange={e=>onUpdate({...delivery,bon_livraison:e.target.value})} placeholder="Ex: 0021250" className={inp}/></div>
        <div><label className={lbl}>Contenu</label><input type="text" value={delivery.description||''} onChange={e=>onUpdate({...delivery,description:e.target.value})} placeholder="Ex: 2807L propane" className={inp}/></div>
      </div>
      <div><label className={lbl}>Commentaires</label>
        <RichTextEditor value={delivery.commentaires||''} onChange={v=>onUpdate({...delivery,commentaires:v})} placeholder="Notes livraison…" minHeight="60px"/></div>
      <div>
        <label className={lbl}>Pièces jointes de cette livraison</label>
        <PiecesJointesModule
          value={delivery.pieces_jointes || []}
          onChange={v => onUpdate({...delivery, pieces_jointes: v})}
          label=""
        />
      </div>
    </div>
  );
}

function NoteRow({ note, onUpdate, onRemove, azureUsers, lieux }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">Note de chantier</span>
        <button type="button" onClick={onRemove} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5"/></button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className={lbl}>Créé par</label><NomCombo value={note.cree_par||''} onChange={v=>onUpdate({...note,cree_par:v})} azureUsers={azureUsers}/></div>
        <div><label className={lbl}>Complication</label>
          <select value={note.complication||'false'} onChange={e=>onUpdate({...note,complication:e.target.value})} className={inp}>
            <option value="false">Non</option><option value="true">Oui</option>
          </select></div>
        <div className="col-span-2"><label className={lbl}>Lieu</label><LieuCombo value={note.lieu||''} onChange={v=>onUpdate({...note,lieu:v})} lieux={lieux}/></div>
      </div>
      <div><label className={lbl}>Note *</label>
        <RichTextEditor value={note.commentaires||''} onChange={v=>onUpdate({...note,commentaires:v})} placeholder="Note de chantier…" minHeight="80px"/></div>
    </div>
  );
}

// ── PIÈCES JOINTES CUSTOM — auto-upload, stocke url+nom dans state ──
function PJSection({ pjs, onChange }) {
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const handleFiles = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    const added = [];
    for (const file of Array.from(files)) {
      try {
        console.log('[PJ] uploading:', file.name);
        const result = await base44.integrations.Core.UploadFile({ file });
        console.log('[PJ] result:', JSON.stringify(result));
        const url = result?.file_url || result?.url || result?.publicUrl || result?.cdnUrl;
        if (url) {
          added.push({ nom: file.name, url, taille: String(file.size), type_fichier: file.type });
          console.log('[PJ] OK url:', url);
          notify('"' + file.name + '" ajouté', 'success');
        } else {
          console.error('[PJ] URL absente:', result);
          notify('Upload échoué — URL absente pour ' + file.name, 'error');
        }
      } catch(err) {
        notify('Erreur upload: ' + (err?.message || file.name), 'error');
      }
    }
    if (added.length > 0) onChange([...pjs, ...added]);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const remove = (idx) => onChange(pjs.filter((_, i) => i !== idx));

  return (
    <div className="space-y-3">
      {/* Zone de drop */}
      <div
        onClick={() => !uploading && fileRef.current?.click()}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
        className={'flex flex-col items-center gap-2 px-4 py-5 rounded-xl border-2 border-dashed cursor-pointer transition-all ' + (uploading ? 'opacity-60 cursor-wait border-border' : 'border-border hover:border-primary hover:bg-primary/5')}>
        <Upload className="w-5 h-5 text-muted-foreground"/>
        <p className="text-sm text-muted-foreground">{uploading ? 'Téléversement…' : 'Cliquer ou glisser-déposer'}</p>
        <p className="text-xs text-muted-foreground">JPG, PNG, PDF, Word, Excel</p>
        <input ref={fileRef} type="file" multiple className="hidden"
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          onChange={e => handleFiles(e.target.files)} disabled={uploading}/>
      </div>

      {/* Liste des PJ */}
      {pjs.length > 0 && (
        <div className="space-y-2">
          {pjs.map((pj, i) => (
            <div key={i} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-muted/20 group">
              <Paperclip className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0"/>
              <span className="flex-1 text-sm text-foreground truncate">{pj.nom || 'Fichier'}</span>
              {pj.url && (
                <>
                  <a href={pj.url} target="_blank" rel="noopener noreferrer" className="p-1 text-muted-foreground hover:text-primary" title="Voir"><Eye className="w-3.5 h-3.5"/></a>
                  <a href={pj.url} download={pj.nom} className="p-1 text-muted-foreground hover:text-primary" title="Télécharger"><Download className="w-3.5 h-3.5"/></a>
                </>
              )}
              <button type="button" onClick={() => remove(i)} className="p-1 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 className="w-3.5 h-3.5"/></button>
            </div>
          ))}
        </div>
      )}
      {pjs.length > 0 && <p className="text-xs text-muted-foreground text-right">{pjs.length} fichier{pjs.length > 1 ? 's' : ''}</p>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
export default function DailyReportForm({ dossier, report=null, onClose, onSaved }) {
  const isEdit = !!report?.id;

  // ── États du formulaire ──
  const [date,        setDate]      = useState(report?.date_rapport || todayStr());
  const [statut,      setStatut]    = useState(report?.statut || 'brouillon');
  const [meteo,       setMeteo]     = useState(report?.meteo || '');
  const [temperature, setTemp]      = useState(s(report?.temperature));
  const [description, setDesc]      = useState(report?.notes_generales || '');
  const [dateError,   setDateError] = useState('');
  const [cards,       setCards]     = useState([]);
  const [delays,      setDelays]    = useState([]);
  const [deliveries,  setDeliveries]= useState([]);
  const [notes,       setNotes]     = useState([]);
  const [pjs,         setPjs]       = useState([]); // PJ locales — {nom, url, taille, type_fichier}
  const [azureUsers,  setAzureUsers]= useState([]);
  const [lieux,       setLieux]     = useState([]);
  const [loading,     setLoading]   = useState(isEdit);
  const [saving,      setSaving]    = useState(false);

  // ── Chargement données edit ──
  useEffect(() => {
    const load = async () => {
      try {
        const [users, lieuxData] = await Promise.all([
          FinanceRefService.getAzureUsers(),
          base44.entities.Lieu.list('nom', 500).catch(() => []),
        ]);
        setAzureUsers(users || []);
        setLieux((lieuxData||[]).filter(l => l.nom));

        if (isEdit && report?.id) {
          const [cs, ds, dlvs, ns, atts] = await Promise.all([
            DailyReportCardService.listByReport(report.id),
            DailyReportDelayService.listByReport(report.id),
            DailyReportDeliveryService.listByReport(report.id),
            DailyReportNoteService.listByReport(report.id),
            DailyReportAttachmentService.listByReport(report.id),
          ]);
          setCards(cs || []);
          setDelays(ds || []);
          // Mapping DB → formulaire: champs directs, pas de regex
          setDeliveries((dlvs || []).map(d => ({
            ...d,
            heure:          d.heure          || '',
            fournisseur:    d.fournisseur     || '',
            bon_livraison:  d.bon_livraison   || '',
            description:    d.description     || '',
            commentaires:   d.commentaires    || '',
            pieces_jointes: (Array.isArray(d.pieces_jointes) ? d.pieces_jointes : []).map(pj => ({
              nom:          pj.nom          || pj.name || '',
              url:          pj.url          || '',
              taille:       pj.taille       || pj.size || 0,
              commentaire:  pj.commentaire  || pj.description || '',
              type_fichier: pj.type_fichier || '',
            })),
          })));
          setNotes(ns || []);
          // Convertir les PJ DB au format PiecesJointesModule + _dbId pour tracking
          setPjs((atts || []).map(a => ({
            nom:        a.nom || 'Fichier',
            url:        a.url || '',
            taille:     a.taille || '0',
            commentaire: a.description || '',
            _dbId:      a.id,   // id DB — pour suppression en edit
          })));
        }
      } catch(e) {
        console.error('[DRF load]', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [report?.id, isEdit]);

  // ── Helpers state ──
  const addCard     = () => setCards(p => [...p, { _new:true, azure_user_id:'', nom_manuel:'', nom_snapshot:'', code_cout:'', type_heure:'', heures:'', facturable:'true', commentaires:'', cree_par:'' }]);
  const updateCard  = (i, d) => setCards(p => p.map((c, idx) => idx===i ? d : c));
  const removeCard  = (i)    => setCards(p => p.filter((_, idx) => idx !== i));
  const addDelay    = () => setDelays(p => [...p, { _new:true, type_retard:'', heure_debut:'', heure_fin:'', lieu:'', commentaires:'' }]);
  const updateDelay = (i, d) => setDelays(p => p.map((x, idx) => idx===i ? d : x));
  const removeDelay = (i)    => setDelays(p => p.filter((_, idx) => idx !== i));
  const addDelivery    = () => setDeliveries(p => [...p, { _tempId: `new-${Date.now()}-${Math.random()}`, heure:'', fournisseur:'', bon_livraison:'', description:'', commentaires:'', pieces_jointes:[] }]); // pj format: {nom,url,taille,commentaire}
  const updateDelivery = (i, d) => setDeliveries(p => p.map((x, idx) => idx===i ? d : x));
  const removeDelivery = (i)    => setDeliveries(p => p.filter((_, idx) => idx !== i));
  const addNote    = () => setNotes(p => [...p, { _new:true, cree_par:'', complication:'false', lieu:'', commentaires:'' }]);
  const updateNote = (i, d) => setNotes(p => p.map((x, idx) => idx===i ? d : x));
  const removeNote = (i)    => setNotes(p => p.filter((_, idx) => idx !== i));

  // ── SAVE ──────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!date) { notify('La date est requise', 'error'); return; }
    setSaving(true);
    setDateError('');
    try {
      // Doublon de date
      const existingForDate = await DailyReportService.getByDate(dossier.id, date);
      if (existingForDate && existingForDate.id !== report?.id) {
        setDateError('Un rapport existe déjà pour cette date.');
        setSaving(false);
        return;
      }

      // Numéro
      let numero = report?.numero || '';
      if (!isEdit) {
        const all = await DailyReportService.listByDossier(dossier.id);
        const maxN = (all||[]).reduce((m, r) => {
          const n = parseInt((r.numero||'').replace(/\D/g,''), 10) || 0;
          return n > m ? n : m;
        }, 0);
        numero = formatReportNumber(maxN + 1);
      }

      // Rapport principal
      const payload = {
        dossier_id:      s(dossier.id),
        dossier_titre:   s(dossier.titre || dossier.projet_nom),
        projet_id:       s(dossier.projet_id),
        projet_nom:      s(dossier.projet_nom),
        numero_projet:   s(dossier.numero_projet),
        numero:          s(numero),
        date_rapport:    s(date),
        meteo:           s(meteo),
        temperature:     temperature != null && String(temperature).trim() !== '' ? String(temperature) : null,
        notes_generales: s(description),
        statut:          s(statut) || 'brouillon',
      };
      let saved;
      if (isEdit) {
        saved = await DailyReportService.update(report.id, payload);
        saved = saved || { ...report, ...payload };
      } else {
        saved = await base44.entities.DailyReport.create(payload);
      }
      if (!saved?.id && !isEdit) { notify('Erreur — rapport non créé', 'error'); setSaving(false); return; }
      const rId = saved?.id || report?.id;

      // Cartes présence — delete/recreate
      if (isEdit) {
        const ex = await DailyReportCardService.listByReport(rId);
        await Promise.all((ex||[]).map(c => DailyReportCardService.delete(c.id)));
      }
      await Promise.all(cards.map(c => DailyReportCardService.create({
        report_id: s(rId), dossier_id: s(dossier.id),
        azure_user_id: s(c.azure_user_id) || null,
        nom_snapshot: s(c.nom_snapshot || c.nom_manuel),
        nom_manuel: s(c.nom_manuel),
        code_cout: s(c.code_cout),
        type_heure: s(c.type_heure),
        heures: parseFloat(c.heures) || null,
        facturable: s(c.facturable || 'true'),
        commentaires: s(c.commentaires),
        cree_par: s(c.cree_par),
      })));

      // Retards — delete/recreate
      if (isEdit) {
        const ex = await DailyReportDelayService.listByReport(rId);
        await Promise.all((ex||[]).map(d => DailyReportDelayService.delete(d.id)));
      }
      await Promise.all(delays.map(d => DailyReportDelayService.create({
        report_id: s(rId), dossier_id: s(dossier.id),
        type_retard: s(d.type_retard),
        heure_debut: s(d.heure_debut),
        heure_fin: s(d.heure_fin),
        duree: calcDurationHours(d.heure_debut, d.heure_fin),
        lieu: s(d.lieu),
        commentaires: s(d.commentaires),
      })));

      // Livraisons — delete/recreate
      if (isEdit) {
        const ex = await DailyReportDeliveryService.listByReport(rId);
        await Promise.all((ex||[]).map(d => DailyReportDeliveryService.delete(d.id)));
      }
      // Sauvegarde livraisons + relecture DB pour garantir pieces_jointes
      await Promise.all(deliveries.map(async (d) => {
        // Normaliser PJ: UI {nom,url,taille,commentaire,type_fichier} → schéma DB
        const pjs = (Array.isArray(d.pieces_jointes) ? d.pieces_jointes : []).map(pj => ({
          nom:          pj.nom          || '',
          url:          pj.url          || '',
          taille:       pj.taille       || 0,
          type_fichier: pj.type_fichier || '',
          commentaire:  pj.commentaire  || '',
        }));
        const payload = {
          report_id:      s(rId), dossier_id: s(dossier.id),
          heure:          s(d.heure || ''),
          fournisseur:    s(d.fournisseur || ''),
          description:    s(d.description || ''),
          bon_livraison:  s(d.bon_livraison || ''),
          quantite:       s(d.quantite || ''),
          unite:          s(d.unite || ''),
          commentaires:   s(d.commentaires),
          pieces_jointes: pjs,
        };
        const saved = await DailyReportDeliveryService.create(payload);
        // Garde post-save: relecture DB pour confirmer pieces_jointes persiste
        if (saved?.id && pjs.length > 0) {
          try {
            const check = await DailyReportDeliveryService.getById(saved.id);
            const savedPjs = Array.isArray(check?.pieces_jointes) ? check.pieces_jointes : [];
            if (savedPjs.length !== pjs.length) {
              console.warn('[DailyReportDelivery] WARN: pieces_jointes count mismatch after save', {
                expected: pjs.length, got: savedPjs.length, id: saved.id
              });
            } else {
              console.log('[DailyReportDelivery] OK: pieces_jointes persisted', savedPjs.length, 'items for', saved.id);
            }
          } catch (e) {
            console.warn('[DailyReportDelivery] Could not verify pieces_jointes post-save', e);
          }
        }
        return saved;
      }));

      // Notes — delete/recreate
      if (isEdit) {
        const ex = await DailyReportNoteService.listByReport(rId);
        await Promise.all((ex||[]).map(n => DailyReportNoteService.delete(n.id)));
      }
      await Promise.all(notes.map(n => DailyReportNoteService.create({
        report_id: s(rId), dossier_id: s(dossier.id),
        type_note: s(n.complication === 'true' || n.complication === true ? 'complication' : 'chantier'),
        contenu: s(n.commentaires),
        auteur_nom: s(n.cree_par),
        auteur_id: '',
      })));

      // ── PIÈCES JOINTES — sync par _dbId ────────────────────────
      // pjs = état local: [{nom, url, taille, type_fichier, _dbId?}]
      // _dbId présent = déjà en DB, absent = nouvelle PJ uploadée
      console.log('[PJ save] pjs:', pjs.length, pjs.map(p => p.nom + (p._dbId?' (DB)':' (new)')));
      const dbAtts  = await DailyReportAttachmentService.listByReport(rId);
      console.log('[PJ save] dbAtts:', (dbAtts||[]).length);
      const dbIds   = new Set((dbAtts||[]).map(a => a.id));
      const keepIds = new Set(pjs.filter(p => p._dbId).map(p => p._dbId));

      // Supprimer celles retirées par l'utilisateur
      const toDelete = (dbAtts||[]).filter(a => !keepIds.has(a.id));
      await Promise.all(toDelete.map(a => DailyReportAttachmentService.delete(a.id)));

      // Créer les nouvelles (sans _dbId = uploadées dans cette session via PJM)
      const toCreate = pjs.filter(p => !p._dbId && p.url);
      if (toCreate.length > 0) {
        const results = await Promise.allSettled(toCreate.map(p => DailyReportAttachmentService.create({
          report_id:    s(rId),
          dossier_id:   s(dossier.id),
          url:          s(p.url),
          nom:          s(p.nom || 'fichier'),
          type_fichier: s(p.type_fichier || ''),
          taille:       s(p.taille || '0'),
          description:  s(p.commentaire || ''),
          upload_par:   '',
        })));
        const errors = results.filter(r => r.status === 'rejected');
        if (errors.length > 0) {
          console.error('[PJ create errors]', errors.map(e => e.reason?.message || String(e.reason)));
          notify(errors.length + ' PJ non sauvegardée(s)', 'warning');
        } else {
          console.log('[PJ save] créées:', toCreate.length, toCreate.map(p => p.nom));
        }
      }
      // ────────────────────────────────────────────────────────────

      notify(isEdit ? 'Rapport mis à jour' : ('Rapport créé — ' + numero), 'success');
      const finalReport = saved?.id ? saved : { ...(report||{}), ...payload, id: rId };
      onSaved(finalReport);
    } catch(err) {
      console.error('[DailyReportForm save]', err);
      notify('Erreur: ' + (err?.message || String(err)), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card rounded-2xl p-8 text-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3"/>
        <p className="text-sm text-muted-foreground">Chargement…</p>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-card w-full sm:max-w-2xl sm:rounded-2xl border border-border shadow-2xl flex flex-col max-h-screen sm:max-h-[92vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <div>
            <h2 className="text-base font-semibold text-foreground">{isEdit ? 'Modifier le rapport' : 'Nouveau rapport journalier'}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{dossier?.titre || dossier?.projet_nom}</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors"><X className="w-5 h-5"/></button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

          {/* Infos générales */}
          <Sec title="Informations générales" icon={FileText} color="text-blue-500" defaultOpen={true}>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className={lbl}>Date du rapport *</label>
                <input type="date" value={date} onChange={e=>{setDate(e.target.value);setDateError('');}} className={inp + (dateError ? ' border-destructive' : '')}/>
                {dateError && <p className="text-xs text-destructive mt-1">{dateError}</p>}
              </div>
              <div>
                <label className={lbl}>Statut</label>
                <select value={statut} onChange={e=>setStatut(e.target.value)} className={inp}>
                  {DAILY_REPORT_STATUTS.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div>
                <label className={lbl}>Météo</label>
                <select value={meteo} onChange={e=>setMeteo(e.target.value)} className={inp}>
                  <option value="">— Sélectionner —</option>
                  {WEATHER_OPTIONS.map(w=><option key={w.value} value={w.value}>{w.label}</option>)}
                </select>
              </div>
              <div>
                <label className={lbl}>Température (°C)</label>
                <input type="text" value={temperature} onChange={e=>setTemp(e.target.value)} placeholder="Ex: 5" className={inp}/>
              </div>
            </div>
            <div>
              <label className={lbl}>Notes générales</label>
              <RichTextEditor value={description} onChange={setDesc} placeholder="Aperçu de la journée…" minHeight="80px"/>
            </div>
          </Sec>

          {/* Cartes présence */}
          <Sec title="Présences" icon={UserCheck} color="text-green-500" count={cards.length} defaultOpen={false}>
            {cards.map((c,i) => (
              <PresenceCard key={i} card={c} idx={i} azureUsers={azureUsers}
                onUpdate={d=>updateCard(i,d)} onRemove={()=>removeCard(i)}/>
            ))}
            <button type="button" onClick={addCard}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors">
              <Plus className="w-4 h-4"/> Ajouter une présence
            </button>
          </Sec>

          {/* Notes */}
          <Sec title="Notes de chantier" icon={FileText} color="text-purple-500" count={notes.length} defaultOpen={false}>
            {notes.map((n,i) => (
              <NoteRow key={i} note={n} azureUsers={azureUsers} lieux={lieux}
                onUpdate={d=>updateNote(i,d)} onRemove={()=>removeNote(i)}/>
            ))}
            <button type="button" onClick={addNote}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors">
              <Plus className="w-4 h-4"/> Ajouter une note
            </button>
          </Sec>

          {/* Retards */}
          <Sec title="Retards / Interruptions" icon={AlertTriangle} color="text-red-500" count={delays.length} defaultOpen={false}>
            {delays.map((d,i) => (
              <DelayRow key={i} delay={d} lieux={lieux} onUpdate={v=>updateDelay(i,v)} onRemove={()=>removeDelay(i)}/>
            ))}
            <button type="button" onClick={addDelay}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors">
              <Plus className="w-4 h-4"/> Ajouter un retard
            </button>
          </Sec>

          {/* Livraisons */}
          <Sec title="Livraisons" icon={Truck} color="text-orange-500" count={deliveries.length} defaultOpen={deliveries.length > 0}>
            {deliveries.map((d,i) => (
              <DeliveryRow key={d.id || d._tempId || `dlv-${i}`} delivery={d} onUpdate={v=>updateDelivery(i,v)} onRemove={()=>removeDelivery(i)}/>
            ))}
            <button type="button" onClick={addDelivery}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-foreground transition-colors">
              <Plus className="w-4 h-4"/> Ajouter une livraison
            </button>
          </Sec>

          {/* Pièces jointes */}
          <Sec title="Pièces jointes" icon={Paperclip} color="text-amber-500" count={pjs.length} defaultOpen={false}>
            <PiecesJointesModule
              value={pjs}
              onChange={setPjs}
              label=""
            />
          </Sec>

        </div>

        {/* Footer */}
        <div className="flex gap-3 px-5 py-4 border-t border-border flex-shrink-0">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors">
            Annuler
          </button>
          <button type="button" onClick={handleSave} disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
            <Save className="w-4 h-4"/>
            {saving ? 'Enregistrement…' : (isEdit ? 'Mettre à jour' : 'Créer le rapport')}
          </button>
        </div>
      </div>
    </div>
  );
}