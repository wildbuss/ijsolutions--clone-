// v2026-05-06 — Athis: type_reunion renommé, SmartTitreField→TiptapEditor, statut réunion persisté
import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, FileText, MessageSquare, Paperclip, PenTool, Save, Download, Send, Info } from 'lucide-react';
import RevisionField from '../shared/RevisionField';
import { base44 } from '@/api/base44Client';
import { useApp } from '@/lib/AppContext';
import ProjectSelect from '../common/ProjectSelect';
import LieuDropdown from '../common/LieuDropdown';
import CollapsibleSection from '../shared/CollapsibleSection';
import PiecesJointesModule from '../shared/PiecesJointesModule';
import StatutFormulaireModule from '../shared/StatutFormulaireModule';
import SignatureBlock from '../signature/SignatureBlock';
import TiptapEditor from '../shared/TiptapEditor';
import { notify } from '../../lib/useNotifications';
import { sanitizeForm } from '../../lib/sanitizeForm';


const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring transition-colors hover:border-primary/50 hover:bg-accent/30";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

// ── SmartTitreField: dropdown from PointDiscussion DB ──
// Athis: titre du point = TiptapEditor avec mises en forme seulement (pas de dropdown BDD)
function SmartTitreField({ value, onChange }) {
  return (
    <TiptapEditor
      value={value || ''}
      onChange={onChange}
      rows={1}
      placeholder="Titre du point de discussion…"
    />
  );
}

// ── ParticipantsModule: tableau complet avec sélecteur Azure + champs auto-remplis ──
function ParticipantsModule({ selected = [], onChange, currentUser, azureUsers }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = azureUsers.filter(u =>
    !search ||
    (u.full_name || '').toLowerCase().includes(search.toLowerCase()) ||
    (u.email || '').toLowerCase().includes(search.toLowerCase())
  );

  const isSelected = (u) => selected.some(p => p.user_id === u.id || p.email === u.email);

  const addFromAzure = (u) => {
    if (isSelected(u)) return;
    onChange([...selected, {
      user_id: u.id || u.azure_id || '',
      nom: u.full_name || u.email,
      role: u.job_title || '',
      email: u.email || '',
      telephone: u.phone || '',
      entreprise: u.department || '',
      presence: 'present',
    }]);
    setSearch('');
    setOpen(false);
  };

  const addBlank = () => {
    onChange([...selected, {
      user_id: '',
      nom: '',
      role: '',
      email: '',
      telephone: '',
      entreprise: '',
      presence: 'present',
    }]);
  };

  const update = (i, field, val) => {
    const arr = [...selected];
    arr[i] = { ...arr[i], [field]: val };
    onChange(arr);
  };

  const remove = (i) => {
    onChange(selected.filter((_, idx) => idx !== i));
  };

  return (
    <div className="space-y-3">
      {/* Sélecteur Azure */}
      <div ref={ref} className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              placeholder="Rechercher un participant Azure…"
              className={inputCls}
            />
          </div>
          <button type="button" onClick={addBlank}
            className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 whitespace-nowrap">
            <Plus className="w-3.5 h-3.5" /> Ajouter manuellement
          </button>
        </div>
        {open && (search.length > 0 || filtered.length > 0) && (
          <div className="absolute z-50 left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg max-h-56 overflow-y-auto">
            {filtered.slice(0, 20).map(u => (
              <button key={u.id} type="button" onMouseDown={() => addFromAzure(u)}
                disabled={isSelected(u)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm text-left transition-colors
                  ${isSelected(u) ? 'opacity-40 cursor-not-allowed' : 'hover:bg-accent'}`}>
                <div className="w-7 h-7 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {(u.full_name || u.email || '?')[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground truncate">{u.full_name || u.email}</div>
                  <div className="text-xs text-muted-foreground">{u.job_title || ''}{u.department ? ` · ${u.department}` : ''}</div>
                </div>
                {isSelected(u) && <span className="text-xs text-green-600 font-medium">✓ Ajouté</span>}
              </button>
            ))}
            {filtered.length === 0 && search && (
              <p className="px-3 py-2 text-xs text-muted-foreground italic">Aucun résultat pour "{search}"</p>
            )}
          </div>
        )}
      </div>

      {/* Tableau des participants */}
      {selected.length > 0 && (
        <div className="space-y-2">
          {selected.map((p, i) => (
            <div key={i} className="border border-border rounded-xl p-3 space-y-2">
              {/* Ligne 1 : Nom, Titre, Courriel + bouton supprimer */}
              <div className="flex gap-2 items-start">
                <input
                  value={p.nom || ''}
                  onChange={e => update(i, 'nom', e.target.value)}
                  placeholder="Nom complet"
                  className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <input
                  value={p.role || ''}
                  onChange={e => update(i, 'role', e.target.value)}
                  placeholder="Titre / Poste"
                  className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <input
                  type="email"
                  value={p.email || ''}
                  onChange={e => update(i, 'email', e.target.value)}
                  placeholder="courriel@exemple.com"
                  className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <button type="button" onClick={() => remove(i)}
                  className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors flex-shrink-0 border border-transparent hover:border-destructive/20">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              {/* Ligne 2 : Téléphone, Entreprise, Présence */}
              <div className="flex gap-2 items-center">
                <input
                  value={p.telephone || ''}
                  onChange={e => update(i, 'telephone', e.target.value)}
                  placeholder="Téléphone"
                  className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <input
                  value={p.entreprise || ''}
                  onChange={e => update(i, 'entreprise', e.target.value)}
                  placeholder="Entreprise"
                  className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <div className="flex gap-3 flex-shrink-0">
                  {['present', 'non_present'].map(val => (
                    <label key={val} className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="radio"
                        name={`presence-${i}`}
                        value={val}
                        checked={(p.presence || 'present') === val}
                        onChange={() => update(i, 'presence', val)}
                        className="accent-primary"
                      />
                      <span className={val === 'present' ? 'font-medium text-foreground' : 'text-muted-foreground'}>
                        {val === 'present' ? 'Présent' : 'Absent'}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ReunionForm({ reunion, projets, projetIdFixed, onSave, onCancel, onDownloadPDF, onEmail, t }) {
  const { currentUser } = useApp();
  const [saving, setSaving] = useState(false); 
  const [signaturesSecurisees, setSignaturesSecurisees] = useState(reunion?.signatures_securisees || []);
  // Re-sync signatures quand reunion est rechargé depuis DB
  useEffect(() => {
    if (reunion?.signatures_securisees) {
      setSignaturesSecurisees(reunion.signatures_securisees);
    }
  }, [reunion?.id]);
  // FIX: charger données complètes depuis DB à l'ouverture
  const _dbLoadedRef = React.useRef(false);
  useEffect(() => {
    if (!reunion?.id || _dbLoadedRef.current) return;
    _dbLoadedRef.current = true;
    base44.entities.Reunion.get(reunion.id).then(full => {
      if (!full) return;
      if (full.signatures_securisees?.length) setSignaturesSecurisees(full.signatures_securisees);
      setForm(f => ({
        ...f,
        projet_id:              full.projet_id              ?? f.projet_id,
        projet_nom:             full.projet_nom             ?? f.projet_nom,
        revision:               full.revision               ?? f.revision,
        titre:                  full.titre                  ?? f.titre,
        date_reunion:           full.date_reunion           ?? f.date_reunion,
        heure_debut:            full.heure_debut            ?? f.heure_debut,
        heure_fin:              full.heure_fin              ?? f.heure_fin,
        lieu:                   full.lieu                   ?? f.lieu,
        type_reunion:           full.type_reunion           ?? f.type_reunion,
        statut:                 full.statut                 ?? f.statut,
        priorite:               full.priorite               ?? f.priorite,
        notes_generales:        full.notes_generales        ?? f.notes_generales,
        participants:           full.participants            ?? f.participants,
        points_discussion:      full.points_discussion      ?? f.points_discussion,
        pieces_jointes:         full.pieces_jointes         ?? f.pieces_jointes,
        statut_formulaire:      full.statut_formulaire      ?? f.statut_formulaire,
        prochaine_reunion:      full.prochaine_reunion      ?? f.prochaine_reunion,
        prochaine_reunion_date: full.prochaine_reunion_date ?? f.prochaine_reunion_date,
        prochaine_reunion_lieu: full.prochaine_reunion_lieu ?? f.prochaine_reunion_lieu,
      }));
    }).catch(() => {});
  }, [reunion?.id]);

  const [azureUsers, setAzureUsers] = useState([]);

  const [revError, setRevError] = useState('');

const [form, setForm] = useState({
  projet_id: reunion?.projet_id || projetIdFixed || '',
  revision: reunion?.revision || reunion?.numero || '',
  titre: reunion?.titre || '',
  date_reunion: reunion?.date_reunion || '',
  heure_debut: reunion?.heure_debut || '',
  heure_fin: reunion?.heure_fin || '',
  lieu: reunion?.lieu || '',
  type_reunion: reunion?.type_reunion || '',
  priorite: reunion?.priorite || '',
  statut: reunion?.statut || '',
  participants: reunion?.participants || [],
  points_discussion: reunion?.points_discussion || [],
  notes_generales: reunion?.notes_generales || '',
  pieces_jointes: reunion?.pieces_jointes || [],
  statut_formulaire: reunion?.statut_formulaire || 'brouillon',
  sync_statut: reunion?.sync_statut || 'pending',
  prochaine_reunion: reunion?.prochaine_reunion ?? false,
  prochaine_reunion_date: reunion?.prochaine_reunion_date || '',
  prochaine_reunion_lieu: reunion?.prochaine_reunion_lieu || '',
});

  // Load Azure users
  useEffect(() => {
    base44.entities.AzureUser.list('full_name', 500)
      .then(list => setAzureUsers((list || []).filter(u => u.email)))
      .catch(() => {});
  }, []);

  // Auto-add current user as first participant
  useEffect(() => {
    if (currentUser && form.participants.length === 0) {
      setForm(f => ({
        ...f,
        participants: [{
          user_id: currentUser.id || '',
          nom: currentUser.full_name || currentUser.email,
          prenom: '',
          role: currentUser.role || '',
          email: currentUser.email || '',
          telephone: '',
          avatar_url: '',
        }]
      }));
    }
  }, [currentUser]);

  // Auto-numérotation révision REU-XXX — toujours recalculée pour une nouvelle réunion
  useEffect(() => {
    if (!reunion?.id) {
      base44.entities.Reunion.list('-created_date', 500).then(existing => {
        const nums = existing.map(r => {
          const raw = r.revision || r.numero || '';
          const m = raw.match(/(\d+)$/);
          return m ? parseInt(m[1]) : 0;
        });
        const next = (Math.max(0, ...nums) + 1).toString().padStart(4, '0');
        const n = `REU-${next}`;
        setForm(f => ({ ...f, revision: n })); // toujours forcer le nouveau numéro
      });
    }
  }, []);

  const handle = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Points de discussion — gestion complète
     const addPoint = () => handle('points_discussion', [...form.points_discussion, {
  numero: form.points_discussion.length + 1,
  titre: '',
  notes: '',
  priorite: '',
  statut: 'ouvert',
  affectation: '',
  echeance: ''
 }]);
  const updatePoint = (i, k, v) => {
    const arr = [...form.points_discussion];
    arr[i] = { ...arr[i], [k]: v };
    handle('points_discussion', arr);
  };
  const removePoint = (i) => {
    const arr = form.points_discussion.filter((_, idx) => idx !== i).map((p, idx) => ({ ...p, numero: idx + 1 }));
    handle('points_discussion', arr);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.titre) { notify('Le titre est requis.', 'error'); return; }
    if (!form.date_reunion) { notify('La date est requise.', 'error'); return; }
    setSaving(true);
    const now = new Date().toISOString();
    const data = { ...form, signatures_securisees: signaturesSecurisees, sync_statut: 'saved', sync_date: now };
    await onSave(sanitizeForm(data));
    setSaving(false);
  };

  const handleDownload = async () => {
    if (!form.titre) { notify('Le titre est requis avant d\'exporter le PDF.', 'error'); return; }
    if (onDownloadPDF) onDownloadPDF({ ...form, signatures_securisees: signaturesSecurisees });
  };

  return (
    <form onSubmit={submit} className="space-y-4">

      {/* Informations générales */}
      <CollapsibleSection title="Informations générales" defaultOpen={true} icon={FileText} iconColor="text-blue-600">
        <div className="space-y-4 mt-2">
          {!projetIdFixed && (
            <div>
              <label className={labelCls}>Projet *</label>
              <ProjectSelect value={form.projet_id} onChange={(id, nom, numero) => setForm(f => ({ ...f, projet_id: id, projet_nom: nom }))} />
            </div>
          )}

          <div>
            <label className={labelCls}>Titre de la réunion *</label>
            <TiptapEditor value={form.titre} onChange={v => handle('titre', v)} rows={2} placeholder="Ex: Réunion de chantier…" />
          </div>

          <div>
            <label className={labelCls}>Numéro de la réunion</label>
            <RevisionField
              value={form.revision}
              prefix="REU"
              onChange={v => { handle('revision', v); setRevError(''); }}
              error={revError}
              label=""
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
       <div>
    <label className={labelCls}>Date de la réunion *</label>
    <input type="date" value={form.date_reunion} onChange={e => handle('date_reunion', e.target.value)} className={inputCls} />
     </div>
      <div>
    <label className={labelCls}>Heure de la réunion</label>
    <input type="time" value={form.heure_debut} onChange={e => handle('heure_debut', e.target.value)} className={inputCls} />
      </div>
     <div>
    <label className={labelCls}>Lieu de la réunion *</label>
    <LieuDropdown value={form.lieu} onChange={v => handle('lieu', v)} projet_id={form.projet_id || projetIdFixed} placeholder="Sélectionner ou ajouter un lieu…" />
      </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
       <label className={labelCls}>Type / statut de la réunion</label>
    <select
      value={form.type_reunion || ''}
      onChange={e => handle('type_reunion', e.target.value)}
      className={inputCls}
      >
      <option value="">— Sélectionner —</option>
      <option value="ordre_du_jour">Ordre du jour</option>
      <option value="reunion">Réunion</option>
    </select>
  </div>


  <div>
    <label className={labelCls}>Priorité</label>
    <select
      value={form.priorite}
      onChange={e => handle('priorite', e.target.value)}
      className={inputCls} 
      >
      <option value="">— Sélectionner —</option>
      <option value="faible">Faible</option>
      <option value="moyen">Moyen</option>
      <option value="eleve">Élevé</option>
    </select>
  </div>
</div>
          <div>
            <label className={labelCls}>Participants</label>
            <ParticipantsModule
              selected={form.participants}
              onChange={v => handle('participants', v)}
              currentUser={currentUser}
              azureUsers={azureUsers}
            />
          </div>
        </div>
      </CollapsibleSection>

      {/* Points de discussion */}
      <CollapsibleSection title="Points de discussion" defaultOpen={false} icon={MessageSquare} iconColor="text-orange-600">
        <div className="space-y-3 mt-2">
          {form.points_discussion.map((pt, i) => (
            <div key={i} className="bg-muted/30 rounded-lg p-4 border border-border space-y-3">
              {/* Entête: Numéro, Titre, Supprimer */}
              <div className="flex items-start gap-3">
                <div className="text-sm font-bold text-muted-foreground bg-muted px-2 py-1 rounded flex-shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1">
                  <SmartTitreField value={pt.titre} onChange={v => updatePoint(i, 'titre', v)} />
                </div>
                <button type="button" onClick={() => removePoint(i)} className="p-1.5 rounded hover:bg-destructive/10 text-destructive flex-shrink-0">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Procès Verbal */}
              <div>
              <label className={labelCls}>Procès Verbal</label>
              <TiptapEditor value={pt.notes || ''} onChange={v => updatePoint(i, 'notes', v)} rows={3} placeholder="Notes sur ce point de discussion…" />
              </div>

             {/* Grille: Priorité, Statut, Affectation, Échéance */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
             <div>
             <label className={labelCls}>Priorité</label>
             <select
              value={pt.priorite || ''}
              onChange={e => updatePoint(i, 'priorite', e.target.value)}
             className={inputCls}
              >
             <option value="">— Sélectionner —</option>
             <option value="faible">Faible</option>
             <option value="moyen">Moyen</option>
             <option value="eleve">Élevé</option>
               </select>
                </div>

              {/* Statut OUVERT/FERMÉ */}
             <div>
            <label className={labelCls}>Statut</label>
            <div className="flex gap-2">
              {[
          { val: 'ouvert', label: 'Ouvert', active: 'bg-green-500 text-white border-green-500' },
          { val: 'ferme', label: 'Fermé', active: 'bg-red-400 text-white border-red-400' },
              ].map(({ val, label, active }) => (
          <button
            key={val}
            type="button"
            onClick={() => updatePoint(i, 'statut', val)}
            className={`flex-1 px-3 py-2 text-sm rounded-lg border font-medium transition-colors
          ${(pt.statut || 'ouvert') === val
            ? active
            : 'border-border text-muted-foreground hover:bg-accent/40 hover:border-primary/40'}`}
            >
             {label}
              </button>
                      ))}
                 </div>
                   </div>                

                {/* Affectation */}
                <div>
                  <label className={labelCls}>Affectation</label>
                  <select value={pt.affectation || ''} onChange={e => updatePoint(i, 'affectation', e.target.value)} className={inputCls}>
                    <option value="">— Non assigné —</option>
                    {azureUsers.map(u => (
                      <option key={u.id} value={u.full_name || u.email}>
                        {u.full_name || u.email}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Échéance */}
                <div>
                  <label className={labelCls}>Échéance</label>
                  <input type="date" value={pt.echeance || ''} onChange={e => updatePoint(i, 'echeance', e.target.value)} className={inputCls} />
                </div>
              </div>
            </div>
          ))}

          <button type="button" onClick={addPoint}
            className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 transition-colors">
            <Plus className="w-3.5 h-3.5" /> Ajouter un point de discussion
          </button>
        </div>
      </CollapsibleSection>

      {/* Notes générales / Procès-verbal */}
      <CollapsibleSection title="Notes générales / Procès-verbal" defaultOpen={false} icon={FileText} iconColor="text-gray-600">
        <div className="mt-2">
          <TiptapEditor
            value={form.notes_generales || ''}
            onChange={v => handle('notes_generales', v)}
            rows={10}
            placeholder="Rédiger le procès-verbal ou les notes générales de la réunion…"
          />
        </div>
      </CollapsibleSection>

      {/* Pièces jointes */}
      <CollapsibleSection title="Pièces jointes" defaultOpen={false} icon={Paperclip} iconColor="text-amber-600">
        <div className="mt-2">
          <PiecesJointesModule value={form.pieces_jointes} onChange={v => handle('pieces_jointes', v)} />
        </div>
      </CollapsibleSection>

      {/* Signature */}
      <CollapsibleSection title="Signatures électroniques" defaultOpen={false} icon={PenTool} iconColor="text-purple-600">
        <div className="mt-2">
          <SignatureBlock
            signatures={signaturesSecurisees}
            onChange={setSignaturesSecurisees}
            isLocked={false}
            formData={form}
            currentUser={currentUser}
          />
        </div>
      </CollapsibleSection>

      {/* Prochaine réunion (visible à l'écran uniquement — jamais dans le PDF) */}
      <CollapsibleSection title="Prochaine réunion" defaultOpen={false} icon={Info} iconColor="text-blue-500">
        <div className="mt-2 space-y-3">
          <p className="text-xs text-muted-foreground italic">Cette section est visible uniquement à l'écran et n'apparaît pas dans le PDF exporté.</p>
          <div className="flex items-center gap-3">
            <button type="button"
              onClick={() => handle('prochaine_reunion', !form.prochaine_reunion)}
              className={`px-5 py-2 text-sm rounded-lg border font-medium transition-colors ${form.prochaine_reunion ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}>
              {form.prochaine_reunion ? '✓ Oui — Prochaine réunion prévue' : 'Non — Pas de prochaine réunion'}
            </button>
          </div>
          {form.prochaine_reunion && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-muted/30 rounded-lg border border-border">
              <div>
                <label className={labelCls}>Date de la prochaine réunion</label>
                <input type="date" value={form.prochaine_reunion_date} onChange={e => handle('prochaine_reunion_date', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Lieu de la prochaine réunion</label>
                <LieuDropdown value={form.prochaine_reunion_lieu} onChange={v => handle('prochaine_reunion_lieu', v)} projet_id={form.projet_id || projetIdFixed} placeholder="Lieu…" />
              </div>
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* Statut du formulaire */}
      <CollapsibleSection title="Statut du formulaire" defaultOpen={false} icon={FileText} iconColor="text-gray-600">
        <div className="mt-2">
          <StatutFormulaireModule value={form.statut_formulaire} onChange={v => handle('statut_formulaire', v)} />
        </div>
      </CollapsibleSection>

      {/* Actions */}
      <div className="flex gap-2 justify-end pt-2 border-t border-border flex-wrap">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
          Annuler
        </button>
        <button type="button" onClick={handleDownload}
          className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
          <Download className="w-4 h-4" /> Télécharger PDF
        </button>
        {onEmail && (
          <button type="button" onClick={() => onEmail({ ...form, signatures_securisees: signaturesSecurisees })}
            className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
            <Send className="w-4 h-4" /> Envoyer
          </button>
        )}
        <button type="submit" disabled={saving}
          className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium disabled:opacity-50">
          <Save className="w-4 h-4" /> {saving ? 'Enregistrement…' : 'Sauvegarder'}
        </button>
      </div>
    </form>
  );
}