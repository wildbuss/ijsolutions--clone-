import { useState, useEffect } from 'react';
import  LinkedPlansInput  from '../shared/LinkedPlansInput';
import { stripHtmlTags } from '../../lib/htmlUtils';
import { base44 } from '@/api/base44Client';
import { sanitizeForm } from '../../lib/sanitizeForm';
import { Trash2, PenTool, AlertCircle, FileText, Paperclip, Users, Tag } from 'lucide-react';
import LieuDropdown from '../common/LieuDropdown';
import { useTypeObservation } from '../../hooks/useParametres';
import TiptapEditor from '../shared/TiptapEditor';
import { useApp } from '@/lib/AppContext';
import UserSelect from '../shared/UserSelect';
import SignatureBlock from '../signature/SignatureBlock';
import LockBanner from '../signature/LockBanner';
import { notify } from '../../lib/useNotifications';
import ProjectSelect from '../common/ProjectSelect';
import CollapsibleSection from '../shared/CollapsibleSection';
import RevisionField from '../shared/RevisionField';
import PiecesJointesModule from '../shared/PiecesJointesModule';
import StatutFormulaireModule from '../shared/StatutFormulaireModule';

// v2026-05-06 — renommages Mathis + champs description obs + mesure corrective + suppression pièces jointes globales

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

export const STATUTS = [
  { value: 'initie', label: 'Initié' },
  { value: 'ferme', label: 'Fermé' },
];

export const PRIORITES = [
  { value: 'faible', label: 'Faible' },
  { value: 'moyen', label: 'Moyen' },
  { value: 'eleve', label: 'Élevé' },
];

export const COMPORTEMENTS = [
  'Accès/Sortie','Vêtements','Environnement','Équipement','Ergonomie',
  'Conditions du sol','Garde/barrière','Entretien ménager','Informations/signalisation',
  'Éclairage','Sélection de matériaux','Bruit','ÉPI','Sécurité',
  'Étaiement/contreventement','Énergie emmagasinée','Outil','Circulation',
  'Contrôles de circulation','Ventilation','Météo','Disposition de poste de travail',
];

export const CONDITIONS = [
  'Affectation/Personnel','Autorisation','Communication','Distraction','Chahut',
  'Verrouiller/taguer','Méthodes/procédures/règles','Inconduite','Planification',
  'Position/posture','ÉPI','Vitesse/distance','Stress','Supervision','Formation','Utiliser',
];

export const DANGERS = [
  'Pris dans/entre','Produit chimique','Électrique','Environnemental',
  'Ergonomique (mouvements répétitifs)','Exposition','Chute',
  'Chaleur/feu/explosion/Empalement/Surmenage','Rayonnement','Appareil respiratoire',
  'Glissade','Frappé par','Trébuchement','Violence',
];

function MultiSelect({ label, options, selected = [], onChange }) {
  const toggle = (val) => {
    const next = selected.includes(val) ? selected.filter(v => v !== val) : [...selected, val];
    onChange(next);
  };
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="border border-input rounded-lg p-2 max-h-36 overflow-y-auto bg-background space-y-0.5">
        {options.map(opt => (
          <label key={opt} className="flex items-center gap-2 cursor-pointer px-1 py-0.5 rounded hover:bg-muted/50 text-sm">
            <input type="checkbox" checked={selected.includes(opt)} onChange={() => toggle(opt)} className="rounded border-input" />
            <span className="text-foreground">{opt}</span>
          </label>
        ))}
      </div>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1.5">
          {selected.map(s => (
            <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
              {s}
              <button type="button" onClick={() => toggle(s)} className="hover:text-destructive">×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function DistributionSection({ selected = [], onChange, users }) {
  const add = (email) => {
    if (email && !selected.includes(email)) onChange([...selected, email]);
  };
  const remove = (email) => onChange(selected.filter(e => e !== email));
  return (
    <div>
      <label className={labelCls}>Distribution (destinataires courriel)</label>
      <select onChange={e => { add(e.target.value); e.target.value = ''; }} defaultValue="" className={inputCls}>
        <option value="">Ajouter un utilisateur…</option>
        {users.filter(u => !selected.includes(u.email)).map(u => (
          <option key={u.id} value={u.email}>{u.full_name || u.email} ({u.email})</option>
        ))}
      </select>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {selected.map(email => {
            const u = users.find(x => x.email === email);
            return (
              <span key={email} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-medium border border-teal-200">
                {u?.full_name || email}
                <button type="button" onClick={() => remove(email)} className="hover:text-destructive"><Trash2 className="w-2.5 h-2.5" /></button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ObservationForm({ item, projets, projetIdFixed, dbLocale, onSave, onCancel }) {
  const { users, currentUser } = useApp();
  const { items: typesObsItems } = useTypeObservation();
  const [saving, setSaving] = useState(false);
  const [revError, setRevError] = useState('');
  const [signaturesSecurisees, setSignaturesSecurisees] = useState(item?.signatures_securisees || []);
  // FIX GLOBAL: re-sync signatures quand item est rechargé (réouverture ou .get() async)
  useEffect(() => {
    if (item?.signatures_securisees) {
      setSignaturesSecurisees(item.signatures_securisees);
    }
  }, [item?.id]);
  const [entrepreneurs, setEntrepreneurs] = useState([]);
  const isLocked = item?.is_locked === true;

  useEffect(() => {
    base44.entities.EntrepreneurResponsable.list('nom', 200)
      .then(list => setEntrepreneurs((list || []).filter(e => e.actif !== false)))
      .catch(() => {});
  }, []);

  const [form, setForm] = useState({
    projet_id:            item?.projet_id            ?? projetIdFixed ?? '',
    numero_projet:        item?.numero_projet         ?? '',
    titre:                item?.titre                 ?? '',
    revision:             item?.revision || item?.numero || '',
    type_observation:     item?.type_observation      ?? '',
    statut:               item?.statut                ?? 'initie',
    priorite:             item?.priorite              ?? 'moyen',
    date_observation:     item?.date_observation      ?? new Date().toISOString().slice(0, 10),
    date_creation:        item?.date_creation         ?? new Date().toISOString().slice(0, 10),
    date_notification:    item?.date_notification     ?? '',
    date_echeance:        item?.date_echeance         ?? '',
    personne_assignee:    item?.personne_assignee     ?? '',
    metier:               item?.metier                ?? '',
    origine:              item?.origine               ?? '',
    prive:                item?.prive                 ?? false,
    lieu:                 item?.lieu                  ?? '',
    entreprise:           item?.entreprise            ?? '',
    // Champs retirés du formulaire (Mathis) mais conservés en DB pour rétrocompat
    rapporte_par:         item?.rapporte_par          ?? '',
    cree_par:             item?.cree_par              ?? '',
    ferme_par:            item?.ferme_par             ?? '',
    repondu_par:          item?.repondu_par           ?? '',
    // Champs description enrichis (Mathis)
    titre_description:    item?.titre_description     ?? '',
    article_reference_desc: item?.article_reference_desc ?? '',
    photos_description:   item?.photos_description    ?? [],
    description:          item?.description           ?? '',
    // Mesure corrective (renommé depuis "Action corrective")
    titre_mesure:         item?.titre_mesure          ?? '',
    actions_correctives:  item?.actions_correctives   ?? '',
    article_reference_mesure: item?.article_reference_mesure ?? '',
    photos_mesure:        item?.photos_mesure         ?? [],
    notes:                item?.notes                 ?? '',
    comportements_contributifs: item?.comportements_contributifs ?? [],
    conditions_contributives:   item?.conditions_contributives   ?? [],
    dangers:                    item?.dangers                    ?? [],
    distribution:               item?.distribution               ?? [],
    plans_lies:                 item?.plans_lies                 ?? [],
    statut_formulaire:          item?.statut_formulaire          ?? 'brouillon',
  });

  // Auto-numérotation révision OBS-XXX
  useEffect(() => {
    if (!item?.id) {
      base44.entities.Observation.list('-created_date', 500).then(existing => {
        const nums = existing.map(o => {
          const m = (o.revision || o.numero || '').match(/OBS-(\d+)/);
          return m ? parseInt(m[1]) : 0;
        });
        const next = (Math.max(0, ...nums) + 1).toString().padStart(4, '0');
        setForm(f => ({ ...f, revision: f.revision || `OBS-${next}`, numero: f.numero || `OBS-${next}` }));
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (currentUser && !form.cree_par) {
      setForm(f => ({ ...f, cree_par: currentUser.full_name || currentUser.email }));
    }
  }, [currentUser]);

  const h = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const hasSignature = signaturesSecurisees.some(s => s.signed_at);

  const submit = async (e) => {
    e.preventDefault();
    if (isLocked) return;
    setSaving(true);
    const now = new Date().toISOString();
    await onSave(sanitizeForm({
      ...form,
      signatures_securisees: signaturesSecurisees,
      is_locked: hasSignature,
      locked_at: hasSignature ? now : (form.locked_at || ''),
      locked_by: hasSignature ? (currentUser?.full_name || currentUser?.email || 'Utilisateur') : (form.locked_by || ''),
  }));
    setSaving(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {isLocked && <LockBanner locked_at={item?.locked_at} locked_by={item?.locked_by} />}

      {/* Informations générales */}
      <CollapsibleSection title="Informations générales" defaultOpen={true} icon={AlertCircle} iconColor="text-teal-600">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
          <div className="md:col-span-2">
            <label className={labelCls}>Projet</label>
            <ProjectSelect
              value={form.projet_id}
              onChange={(id, nom, numero) => setForm(f => ({ ...f, projet_id: id, projet_nom: nom, numero_projet: numero }))}
              disabled={!!projetIdFixed}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>Titre *</label>
            <TiptapEditor required value={form.titre} onChange={v => h('titre', v)} rows={2} placeholder="Titre de l'observation" />
          </div>
          <div>
            <RevisionField
              value={form.revision}
              prefix="OBS"
              onChange={v => { h('revision', v); setRevError(''); }}
              error={revError}
            />
          </div>
          <div>
            <label className={labelCls}>Statut</label>
            <select value={form.statut} onChange={e => h('statut', e.target.value)} className={inputCls}>
              {STATUTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Privé</label>
            <label className="flex items-center gap-2 min-h-[42px] px-3 py-2 rounded-lg border border-input bg-background">
              <input type="checkbox" checked={!!form.prive} onChange={e => h('prive', e.target.checked)} className="rounded border-input" />
              <span className="text-sm text-foreground">Visible uniquement aux personnes autorisées</span>
            </label>
          </div>
          <div>
            <label className={labelCls}>Priorité</label>
            <select value={form.priorite} onChange={e => h('priorite', e.target.value)} className={inputCls}>
              {PRIORITES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Type d'observation</label>
            <select value={form.type_observation} onChange={e => h('type_observation', e.target.value)} className={inputCls}>
              <option value="">Sélectionner…</option>
              <option value="F4-Quasi Accident">F4-Quasi Accident</option>
              <option value="Environnemental">Environnemental</option>
              <option value="Mesure Corrective">Mesure Corrective</option>
              <option value="Bon-Coup">Bon-Coup</option>
              <option value="Infraction">Infraction</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Date d'observation</label>
            <input type="date" value={form.date_observation} onChange={e => h('date_observation', e.target.value)} className={inputCls} />
          </div>
          {/* Mathis: "Date d'échéance" → "Date d'échéance mesure corrective" */}
          <div>
            <label className={labelCls}>Date d'échéance mesure corrective</label>
            <input type="date" value={form.date_echeance} onChange={e => h('date_echeance', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Lieu</label>
            <LieuDropdown value={form.lieu} onChange={v => h('lieu', v)} projet_id={form.projet_id} placeholder="Sélectionner ou ajouter un lieu…" />
          </div>
          <div>
            <label className={labelCls}>Entreprise / entrepreneur concerné</label>
            <select value={form.entreprise} onChange={e => h('entreprise', e.target.value)} className={inputCls}>
              <option value="">—</option>
              {entrepreneurs.map(e => <option key={e.id} value={e.nom}>{e.nom}</option>)}
            </select>
          </div>
          {/* Mathis: retirer Rapporté par, Fermé par, Répondu par du formulaire visible */}
          <div>
            <label className={labelCls}>Créé par</label>
            <UserSelect value={form.cree_par} onChange={() => {}} readOnly={true} />
          </div>
          <div>
            <label className={labelCls}>Date de création</label>
            <input type="date" value={form.date_creation || ''} onChange={e => h('date_creation', e.target.value)} className={inputCls} readOnly />
          </div>
          <div>
            <label className={labelCls}>Date de notification</label>
            <input type="date" value={form.date_notification || ''} onChange={e => h('date_notification', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Personne assignée</label>
            <UserSelect value={form.personne_assignee} onChange={v => h('personne_assignee', v)} placeholder="— Personne assignée —" />
          </div>
          <div>
            <label className={labelCls}>Métier</label>
            <select value={form.metier || ''} onChange={e => h('metier', e.target.value)} className={inputCls}>
              <option value="">— Métier —</option>
              <option value="agent_securite">Agent de sécurité</option>
              <option value="charge_projet">Chargé de projet</option>
              <option value="surintendant">Surintendant</option>
              <option value="ouvrier">Ouvrier</option>
              <option value="technicien">Technicien</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>Plans liés</label>
            <LinkedPlansInput value={form.plans_lies || []} onChange={v => h('plans_lies', v)} />
          </div>
        </div>
      </CollapsibleSection>

      {/* Description de l'observation (Mathis: renommé + titre + article référence + photos) */}
      <CollapsibleSection title="Description de l'observation" defaultOpen={true} icon={FileText} iconColor="text-gray-600">
        <div className="mt-2 space-y-3">
          <div>
            <label className={labelCls}>Titre</label>
            <TiptapEditor value={form.titre_description} onChange={v => h('titre_description', v)} rows={2} placeholder="Titre de la description…" />
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <TiptapEditor value={form.description} onChange={v => h('description', v)} rows={6} placeholder="Décrire l'observation…" />
          </div>
          <div>
            <label className={labelCls}>Article référence (CSTC, LSST, RSST, EC)</label>
            <TiptapEditor value={form.article_reference_desc} onChange={v => h('article_reference_desc', v)} rows={3} placeholder="Référence réglementaire ou normative…" />
          </div>
          <div>
            <label className={labelCls}>Photos / pièces jointes</label>
            <PiecesJointesModule value={form.photos_description} onChange={v => h('photos_description', v)} />
          </div>
        </div>
      </CollapsibleSection>

      {/* Classification */}
      <CollapsibleSection title="Classification" defaultOpen={false} icon={Tag} iconColor="text-indigo-600">
        <div className="mt-2 space-y-4">
          <MultiSelect label="Comportement contributif" options={COMPORTEMENTS} selected={form.comportements_contributifs} onChange={v => h('comportements_contributifs', v)} />
          <MultiSelect label="Condition contributive" options={CONDITIONS} selected={form.conditions_contributives} onChange={v => h('conditions_contributives', v)} />
          <MultiSelect label="Danger" options={DANGERS} selected={form.dangers} onChange={v => h('dangers', v)} />
        </div>
      </CollapsibleSection>

      {/* Mesure corrective (Mathis: renommé depuis "Action corrective") */}
      <CollapsibleSection title="Mesure corrective" defaultOpen={false} icon={AlertCircle} iconColor="text-orange-600">
        <div className="mt-2 space-y-3">
          <div>
            <label className={labelCls}>Titre</label>
            <TiptapEditor value={form.titre_mesure} onChange={v => h('titre_mesure', v)} rows={2} placeholder="Titre de la mesure corrective…" />
          </div>
          <div>
            <label className={labelCls}>Mesure corrective</label>
            <TiptapEditor value={form.actions_correctives} onChange={v => h('actions_correctives', v)} rows={5} placeholder="Décrire la mesure corrective…" />
          </div>
          {/* Mathis: "Notes complémentaires" → "Article de référence (CSTC, LSST, RSST, EC)" */}
          <div>
            <label className={labelCls}>Article de référence (CSTC, LSST, RSST, EC)</label>
            <TiptapEditor value={form.article_reference_mesure} onChange={v => h('article_reference_mesure', v)} rows={3} placeholder="Référence réglementaire ou normative…" />
          </div>
          <div>
            <label className={labelCls}>Photos / pièces jointes</label>
            <PiecesJointesModule value={form.photos_mesure} onChange={v => h('photos_mesure', v)} />
          </div>
        </div>
      </CollapsibleSection>

      {/* Distribution */}
      <CollapsibleSection title="Distribution" defaultOpen={false} icon={Users} iconColor="text-teal-600">
        <div className="mt-2">
          <DistributionSection selected={form.distribution} onChange={v => h('distribution', v)} users={users} />
          <p className="text-xs text-muted-foreground mt-2">Le PDF sera automatiquement envoyé par courriel à ces destinataires lors de l'enregistrement.</p>
        </div>
      </CollapsibleSection>

      {/* Mathis: Retirer section "Pièces Jointes" globale — les photos sont dans chaque section */}

      {/* Signature */}
      <CollapsibleSection title="Signatures sécurisées" defaultOpen={false} icon={PenTool} iconColor="text-purple-600">
        <div className="mt-2">
          <SignatureBlock
            signatures={signaturesSecurisees}
            onChange={setSignaturesSecurisees}
            isLocked={isLocked}
            formData={form}
            currentUser={currentUser}
          />
        </div>
      </CollapsibleSection>

      {/* Statut du formulaire */}
      <CollapsibleSection title="Statut du formulaire" defaultOpen={false} icon={FileText} iconColor="text-gray-600">
        <div className="mt-2">
          <StatutFormulaireModule value={form.statut_formulaire} onChange={v => h('statut_formulaire', v)} />
        </div>
      </CollapsibleSection>

      {/* Actions */}
      <div className="flex gap-2 justify-end pt-2 border-t border-border">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">Annuler</button>
        {!isLocked ? (
          <button type="submit" disabled={saving}
            className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium disabled:opacity-40 disabled:cursor-not-allowed">
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        ) : (
          <div className="px-4 py-2 text-sm rounded-lg bg-muted text-muted-foreground flex items-center gap-2 cursor-not-allowed">
            <PenTool className="w-4 h-4" /> Document verrouillé (signé)
          </div>
        )}
      </div>
    </form>
  );
}