import { stripHtml } from '@/lib/utils';
import { useState, useEffect, useRef } from 'react';

import {
  AlertTriangle, FileText, Search, Shield, Heart, Users, PenTool,
  RefreshCw, ChevronDown, ChevronUp, Trash2, Upload, CheckCircle,
  XCircle, Loader, Send, Info, Paperclip, Lock
} from 'lucide-react';
import LieuDropdown from '../common/LieuDropdown';
import RevisionField from '../shared/RevisionField';
import ProjectSelect from '../common/ProjectSelect';
import TiptapEditor from '../shared/TiptapEditor';
import SmartMultiField from './SmartMultiField';
import PiecesJointesModule from '../shared/PiecesJointesModule';
import SignatureBlock from '../signature/SignatureBlock';
import { base44 } from '@/api/base44Client';
import { sanitizeForm } from '../../lib/sanitizeForm';
import { serialFetch } from '../../lib/apiQueue';
import { useApp } from '@/lib/AppContext';
import { notify } from '../../lib/useNotifications';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

// v2026-05-06 — types normalisés Mathis, Date actuelle, articles_reference dans Mesures préventives
const TYPES_ACCIDENT = ['Rapport seulement', 'Premiers soins', 'Traitement médical', 'Soins refusés', 'Travail restreint', 'Temps perdu', 'Mort'];

// Correction 5 — 3 statuts uniquement
const STATUTS = ['initie', 'ouvert', 'ferme'];
const STATUT_LABELS = { initie: 'Initié', ouvert: 'Ouvert', ferme: 'Fermé' };
const STATUT_COLORS = {
  initie: 'bg-gray-100 text-gray-700 border-gray-300',
  ouvert: 'bg-blue-100 text-blue-700 border-blue-300',
  ferme:  'bg-green-100 text-green-700 border-green-300',
};

const STATUT_FORMULAIRE_OPTIONS = [
  { value: 'brouillon', label: 'Brouillon', color: 'bg-gray-100 text-gray-600' },
  { value: 'en_cours', label: 'En cours', color: 'bg-blue-100 text-blue-700' },
  { value: 'en_revision', label: 'En révision', color: 'bg-amber-100 text-amber-700' },
  { value: 'ferme', label: 'Fermé', color: 'bg-green-100 text-green-700' },
  { value: 'archive', label: 'Archivé', color: 'bg-gray-100 text-gray-500' },
];

// Correction 10 — Danger: liste fixe
const DANGER_OPTIONS = [
  'Pris dans/entre', 'Produit chimique', 'Électrique', 'Environnemental',
  'Ergonomique (mouvement répétitifs)', 'Exposition Chute',
  'Chaleur/feu/explosion/Empalement/Surmenage', 'Rayonnement',
  'Appareil respiratoire', 'Glissade', 'Frappé par', 'Trébuchement', 'Violence',
];

// Correction 11 — Condition de travail: liste fixe
const CONDITION_OPTIONS = [
  'Accès/Voirie', 'Vêtements', 'Environnement', 'Équipement', 'Ergonomie',
  'Conditions du sol', 'Garde/barrière', 'Entretien ménager',
  'Informations/signalisation', 'Éclairage', 'Sélection de matériaux',
  'Bruit', 'EPI', 'Sécurité', 'Étalement/contreventement',
  'Énergie emmagasinée', 'Outil', 'Circulation', 'Contrôles de circulation',
  'Ventilation', 'Météo', 'Disposition de poste de travail',
];

// Correction 12 — Comportement fautif: liste fixe
const COMPORTEMENT_OPTIONS = [
  'Affectation/Personnel', 'Autorisation', 'Communication', 'Distraction',
  'Chahut', 'Verrouiller/taguer', 'Méthodes/procédures/règles',
  'Inconduite', 'Planification', 'Position/posture', 'EPI',
  'Vitesse/distance', 'Stress', 'Supervision', 'Formation', 'Utiliser',
];

const TYPE_BLESSURE_OPTIONS = {
  'Traumatismes physiques': [
    'Amputation', 'Écrasement', 'Coupure (lacération)', 'Dislocation',
    'Fracture', 'Entorse', 'Foulure', 'Déchirure', 'Égratignure (abrasion)',
    'Ponctuation', 'Piqûre', 'Rupture', 'Démembrement', 'Ecchymose (contusion)',
  ],
  'Brûlures': ['Brûlure (chaleur)', 'Brûlure (chimique)', 'Brûlure (contusion)'],
  'Affections respiratoires et pulmonaires': [
    'Amiantose', 'Asphyxie', 'Maladie de la poussière', 'Silicose', 'Troubles respiratoires',
  ],
  'Affections cardiaques et circulatoires': [
    'Crise cardiaque (infarctus du myocarde)', 'Douleur thoracique (angine de poitrine)', 'Vasculaire',
  ],
  'Affections neurologiques et mentales': [
    'Commotion', 'Perte de conscience (syncope)', 'Trouble mental', 'Stress mental', 'Syndrome du canal carpien',
  ],
  'Chaleur et température': [
    'Épuisement dû à la chaleur (prostration)', 'Coup de chaleur', 'Congélation', 'Hypothermie',
  ],
  'Empoisonnements et expositions': [
    'Empoisonnement (chimique)', 'Empoisonnement (général)', 'Empoisonnement (métal)',
    'Radiation', 'Choc électrique', 'Morsure',
  ],
  'Affections oculaires et sensorielles': [
    'Corps étranger', 'Perte oculaire (énucléation)', 'Perte de vision', 'Déficience auditive', 'Perte auditive',
  ],
  'Affections cutanées et infectieuses': [
    'Cancer', 'Infection', 'Inflammation', 'Hernie',
    'Éruption cutanée / Plaie / Ampoules (dermatite)', 'Maladie contagieuse',
  ],
};

const PARTIES_CORPS_OPTIONS = {
  'Corps entier': ['Corps entier (systémique)'],
  'Tête et visage': [
    'Tête / Crâne', 'Visage', 'Tête (arrière)', 'Œil (droite)', 'Œil (gauche)',
    'Nez', 'Bouche', 'Dents', 'Oreille (droite)', 'Oreille (gauche)',
  ],
  'Cou': ['Cou / Gorge', 'Cou (droite)', 'Cou (gauche)', 'Cou (dos)'],
  'Torse': [
    'Torse / Poitrine', 'Pectoraux (droite)', 'Pectoraux (gauche)', 'Abdomen',
    'Côtes (droite)', 'Côtes (gauche)', 'Dos', 'Haut du dos (gauche)',
    'Bas du dos (droite)', 'Bas du dos (gauche)', 'Colonne vertébrale',
  ],
  'Bassin': ['Bassin', 'Bassin (avant)', 'Aine', 'Fesses', 'Coccyx'],
  'Bras droit': [
    'Bras (droite)', 'Épaule (droite)', 'Haut du bras (droite)', 'Coude (droite)',
    'Avant-bras (droite)', 'Poignet (droite)', 'Main (droite)', 'Paume (droite)',
    'Index (droite)', 'Majeur (droite)', 'Annulaire (droite)', 'Petit doigt (droite)', 'Pouce (droite)',
  ],
  'Bras gauche': [
    'Bras (gauche)', 'Épaule (gauche)', 'Haut du bras (gauche)', 'Coude (gauche)',
    'Avant-bras (gauche)', 'Poignet (gauche)', 'Main (gauche)', 'Paume (gauche)',
    'Index (gauche)', 'Majeur (gauche)', 'Annulaire (gauche)', 'Petit doigt (gauche)', 'Pouce (gauche)',
  ],
  'Jambe droite': [
    'Jambe (droite)', 'Hanche (droite)', 'Partie supérieure jambe (droite)',
    'Genou (droite)', 'Bas de la jambe (droite)', 'Cheville (droite)', 'Pied (droite)', 'Talon (droite)',
  ],
  'Jambe gauche': [
    'Jambe (gauche)', 'Hanche (gauche)', 'Partie supérieure jambe (gauche)',
    'Genou (gauche)', 'Bas de la jambe (gauche)', 'Cheville (gauche)', 'Pied (gauche)', 'Talon (gauche)',
  ],
  "Systèmes de l'organisme": [
    'Système circulatoire', 'Système digestif', 'Système nerveux', 'Psychologique',
    'Système respiratoire', 'Peau',
  ],
};

function Section({ icon: Icon, iconColor, title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button type="button" onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors">
        <div className="flex items-center gap-2.5">
          <Icon className={`w-4 h-4 ${iconColor}`} />
          <span className="font-semibold text-sm text-foreground">{title}</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && <div className="px-5 pb-5 pt-3 border-t border-border">{children}</div>}
    </div>
  );
}

function YesNoToggle({ value, onChange }) {
  return (
    <div className="flex gap-2 mt-1">
      <button type="button" onClick={() => onChange(true)}
        className={`px-5 py-2 text-sm rounded-lg border font-medium transition-colors ${value ? 'bg-green-500 text-white border-green-500' : 'border-border text-muted-foreground hover:bg-muted'}`}>
        OUI
      </button>
      <button type="button" onClick={() => onChange(false)}
        className={`px-5 py-2 text-sm rounded-lg border font-medium transition-colors ${!value ? 'bg-red-400 text-white border-red-400' : 'border-border text-muted-foreground hover:bg-muted'}`}>
        NON
      </button>
    </div>
  );
}

export default function IncidentFormComplete({ item, projets, projetIdFixed, onSave, onCancel }) {
  const { currentUser, users } = useApp();
  const [errors, setErrors] = useState({});
  const [revError, setRevError] = useState('');
  const [numError, setNumError] = useState('');
  const [submitState, setSubmitState] = useState('idle');
  const [syncStatus, setSyncStatus] = useState('pending');
  const [emailStatuts, setEmailStatuts] = useState([]);
  const [signaturesSecurisees, setSignaturesSecurisees] = useState(item?.signatures_securisees || []);
  // FIX GLOBAL: re-sync signatures quand item est rechargé (réouverture ou .get() async)
  useEffect(() => {
    if (item?.signatures_securisees) {
      setSignaturesSecurisees(item.signatures_securisees);
    }
  }, [item?.id]);
  const [entrepreneurs, setEntrepreneurs] = useState([]);
  const sigSectionRef = useRef(null);

  const [form, setForm] = useState({
    projet_id: item?.projet_id ?? projetIdFixed ?? '',
    revision: item?.revision || item?.numero || '',
    // Correction 2 — créé par: non modifiable, figé à la création
    cree_par: item?.cree_par ?? '',
    cree_par_name: item?.cree_par_name ?? '',
    titre: item?.titre ?? '',
    lieu: item?.lieu ?? '',
    // Correction 3 — Date de l'événement
    date_incident: item?.date_incident ?? '',
    // Correction 6 — Heure de l'événement
    heure_evenement: item?.heure_evenement ?? '',
    date_enlevement: item?.date_enlevement ?? '',
    type_incident: item?.type_incident ?? '',
    declaration_type: item?.declaration_type ?? 'a_declarer',
    // Correction 5 — statut initie/ouvert/ferme
    statut: item?.statut ?? 'initie',
    ferme_par: item?.ferme_par ?? '',
    ferme_le: item?.ferme_le ?? '',
    // Correction 6 — entreprise concernée
    entreprise_concernee_id: item?.entreprise_concernee_id ?? '',
    entreprise_concernee_nom: item?.entreprise_concernee_nom ?? '',
    // Correction 7 — Description RichText complet
    description: item?.description ?? '',
    // Pièces jointes sous description (Correction 9)
    pieces_jointes: item?.pieces_jointes ?? [],
    mesures_preventives: item?.mesures_preventives ?? '',
    // Correction 8 — Articles de référence RichText + PJ
    articles_reference: item?.articles_reference ?? '',
    articles_reference_pj: item?.articles_reference_pj ?? [],
    // Corrections 10/11/12 — Enquête: menus déroulants fixes (string unique)
    danger: item?.danger ?? '',
    danger_selection: item?.danger_selection ?? [],
    condition_travail: item?.condition_travail ?? '',
    condition_selection: item?.condition_selection ?? [],
    comportement_fautif: item?.comportement_fautif ?? '',
    comportement_selection: item?.comportement_selection ?? [],
    enquete_pieces_jointes: item?.enquete_pieces_jointes ?? [],
    traitement_requis: item?.traitement_requis ?? false,
    type_blessure: item?.type_blessure ?? [],
    jours_absence: item?.jours_absence ?? 0,
    date_retour_travail: item?.date_retour_travail ?? '',
    nom_fournisseur_traitement: item?.nom_fournisseur_traitement ?? '',
    traite_urgences: item?.traite_urgences ?? false,
    parties_corps_affectees: item?.parties_corps_affectees ?? [],
    jours_travail_restreint: item?.jours_travail_restreint ?? 0,
    // Correction 13 — date_deces toujours visible
    date_deces: item?.date_deces ?? '',
    centre_traitement: item?.centre_traitement ?? '',
    hospitalise: item?.hospitalise ?? false,
    distribution_users: item?.distribution_users ?? [],
    distribution_groupes: item?.distribution_groupes ?? [],
    notifier_utilisateurs: item?.notifier_utilisateurs ?? false,
    signature_image: item?.signature_image ?? '',
    signature_date: item?.signature_date ?? '',
    signature_par: item?.signature_par ?? '',
    statut_formulaire: item?.statut_formulaire ?? 'brouillon',
    sync_statut: item?.sync_statut ?? 'pending',
    email_statuts: item?.email_statuts ?? [],
  });

  const h = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Correction 2 — auto-remplir créé par UNE SEULE FOIS à la création
  useEffect(() => {
    if (currentUser && !item?.id) {
      setForm(f => ({
        ...f,
        cree_par: currentUser.email,
        cree_par_name: currentUser.full_name || currentUser.email,
        signature_par: f.signature_par || currentUser.full_name || currentUser.email,
      }));
    }
  }, [currentUser]);

  // Auto-numérotation révision INC-XXX + charger entrepreneurs en série
  useEffect(() => {
    const load = async () => {
      const [existing, entrs] = await serialFetch([
        () => item?.id ? Promise.resolve([]) : base44.entities.Incident.list('-created_date', 500),
        () => base44.entities.EntrepreneurResponsable.list('nom', 200).catch(() => []),
      ]);
      if (!item?.id && existing.length >= 0) {
        const nums = existing.map(o => {
          const m = (o.revision || o.numero || '').match(/INC-(\d+)/);
          return m ? parseInt(m[1]) : 0;
        });
        const safeNums = nums.filter(n => !isNaN(n) && n > 0);
        const next = (Math.max(0, ...(safeNums.length ? safeNums : [0])) + 1).toString().padStart(4, '0');
        setForm(f => ({ ...f, revision: f.revision || `INC-${next}`, numero: f.numero || `INC-${next}` }));
      }
      setEntrepreneurs((entrs || []).filter(x => x.actif !== false));
    };
    load();
  }, []);

  // Correction 5 — log auto quand fermé
  const handleStatutChange = (newStatut) => {
    const now = new Date().toISOString();
    if (newStatut === 'ferme' && form.statut !== 'ferme') {
      h('statut', newStatut);
      h('ferme_par', currentUser?.full_name || currentUser?.email || '');
      h('ferme_le', now);
    } else {
      h('statut', newStatut);
    }
  };

  // Correction 6 — créer entrepreneur si nouveau
  const handleEntrepreneurCreate = async (nom) => {
    const created = await base44.entities.EntrepreneurResponsable.create({ nom, actif: true });
    setEntrepreneurs(prev => [...prev, created]);
    h('entreprise_concernee_id', created.id);
    h('entreprise_concernee_nom', nom);
  };

  const hasSignature = signaturesSecurisees.some(s => s.signed_at);

  const validate = () => {
    const errs = {};
    if (!form.projet_id && !projetIdFixed) errs.projet_id = 'Projet requis';
    if (!form.date_incident) errs.date_incident = "Date de l'incident requise";
    if (!form.type_incident) errs.type_incident = "Type d'accident requis";
    if (!form.description) errs.description = 'Description requise';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitState('loading');
    setSyncStatus('saving');



    try {
      const now = new Date().toISOString();
      const dataToSave = {
        ...form,
        titre: form.titre || `Incident ${form.type_incident || ''} — ${form.date_incident || ''}`.trim(),
        numero: form.numero || form.revision || '',
        revision: form.revision || form.numero || '',
        signatures_securisees: signaturesSecurisees.map(s => ({
          id:               s.id               || '',
          personne:         s.personne         || '',
          role:             s.role             || '',
          entreprise:       s.entreprise       || '',
          email:            s.email            || '',
          adresse:          s.adresse          || '',
          date:             s.date             || '',
          signed_at:        s.signed_at        || null,
          signature_hash:   s.signature_hash   || null,
          image:            s.image            || null,
          ip:               s.ip               || null,
          user_agent:       s.user_agent       || null,
          signature_locked: s.signature_locked || false,
          signature_locked_at: s.signature_locked_at || '',
          signature_locked_by: s.signature_locked_by || '',
        })),
        is_locked: true,
        locked_at: now,
        locked_by: form.cree_par_name || form.cree_par || 'Utilisateur',
        signature_date: now,
        sync_statut: 'saving',
        sync_date: now,
      };

      let saved;
      if (item?.id) {
        saved = await base44.entities.Incident.update(item.id, dataToSave);
      } else {
        saved = await base44.entities.Incident.create(sanitizeForm(dataToSave));
      }

      const emailResults = [];
      if (form.notifier_utilisateurs && form.distribution_users.length > 0) {
        let resolvedRecipients = [];
        try {
          const res = await base44.functions.invoke('resolveDistributionRecipients', {
            distribution_users: form.distribution_users,
            distribution_groupes: form.distribution_groupes || [],
          });
          resolvedRecipients = res.data?.recipients || [];
        } catch {
          resolvedRecipients = users
            .filter(u => form.distribution_users.includes(u.email || u.id))
            .map(u => ({ email: u.email, name: u.full_name || u.email }));
        }
        for (const r of resolvedRecipients) {
          if (!r.email) continue;
          try {
            await base44.integrations.Core.SendEmail({
              to: r.email,
              subject: `Incident ${form.numero || ''} — ${stripHtml(dataToSave.titre || "")}`,
              body: `Bonjour ${r.name || ''},<br/><br/>Un incident a été enregistré.<br/><br/><b>Numéro:</b> ${form.numero}<br/><b>Type:</b> ${form.type_incident}<br/><b>Date:</b> ${form.date_incident}<br/><b>Lieu:</b> ${form.lieu || '—'}<br/><b>Statut:</b> ${STATUT_LABELS[form.statut]}<br/><br/>Cordialement,<br/>Interlag Construction Hub`,
            });
            emailResults.push({ email: r.email, name: r.name, statut: 'envoye', date: now });
          } catch (err) {
            emailResults.push({ email: r.email, name: r.name, statut: 'echec', date: now, erreur: err.message });
          }
        }
      }

      const finalData = { sync_statut: 'saved', sync_date: now, email_statuts: emailResults };
      if (saved?.id) await base44.entities.Incident.update(saved.id, sanitizeForm( finalData));

      setEmailStatuts(emailResults);
      setSyncStatus('saved');
      setSubmitState('success');
      notify('Incident enregistré avec succès.', 'success');
      setTimeout(() => onSave({ ...dataToSave, ...finalData, id: saved?.id }), 1500);
    } catch {
      setSyncStatus('error');
      setSubmitState('error');
      notify("Erreur lors de l'enregistrement.", 'error');
    }
  };

  const statusFormulaire = STATUT_FORMULAIRE_OPTIONS.find(s => s.value === form.statut_formulaire);

  return (
    <form onSubmit={submit} className="space-y-4">

      {/* SECTION 1 — Informations de base */}
      <Section icon={AlertTriangle} iconColor="text-red-600" title="Informations de base">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
          {!projetIdFixed && (
            <div className="md:col-span-3">
              <label className={labelCls}>Projet *</label>
              <ProjectSelect value={form.projet_id}
                onChange={(id, nom) => setForm(f => ({ ...f, projet_id: id, projet_nom: nom }))} />
              {errors.projet_id && <p className="text-xs text-red-500 mt-0.5">{errors.projet_id}</p>}
            </div>
          )}

          {/* Révision */}
          <div>
            <RevisionField
              value={form.revision}
              prefix="INC"
              onChange={v => { h('revision', v); setRevError(''); }}
              error={revError}
            />
          </div>

          <div className="md:col-span-2">
            <label className={labelCls}>Titre</label>
            <TiptapEditor value={form.titre} onChange={v => h('titre', v)} rows={2}
              placeholder="Titre de l'incident (optionnel, auto-généré si vide)" />
          </div>

          {/* Correction 2 — Créé par: non modifiable, grisé avec cadenas */}
          <div>
            <label className={labelCls}>Créé par</label>
            <div className="relative" title="Champ automatique, non modifiable">
              <input
                value={form.cree_par_name || form.cree_par || ''}
                readOnly
                className={`${inputCls} bg-muted cursor-not-allowed text-muted-foreground pr-8`}
              />
              <Lock className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>

          {/* Correction 6 — Emplacement depuis DB Lieu */}
          <div>
            <label className={labelCls}>Lieu / Emplacement</label>
            <LieuDropdown value={form.lieu} onChange={v => h('lieu', v)}
              projet_id={form.projet_id || projetIdFixed} placeholder="Sélectionner ou ajouter…" />
          </div>

          {/* Correction 6 — Entreprise concernée depuis EntrepreneurResponsable */}
          <div>
            <label className={labelCls}>Entreprise concernée</label>
            <EntrepriseCombobox
              value={form.entreprise_concernee_nom}
              items={entrepreneurs}
              onSelect={(opt) => { h('entreprise_concernee_id', opt.id); h('entreprise_concernee_nom', opt.nom); }}
              onCreate={handleEntrepreneurCreate}
            />
          </div>

          {/* Correction 3 — Date de l'événement */}
          <div>
            <label className={labelCls}>Date de l'incident *</label>
            <input type="date" value={form.date_incident} onChange={e => h('date_incident', e.target.value)}
              className={`${inputCls} ${errors.date_incident ? 'border-red-500' : ''}`} />
            {errors.date_incident && <p className="text-xs text-red-500 mt-0.5">{errors.date_incident}</p>}
          </div>

          {/* Correction 6 — Heure de l'événement */}
          <div>
            <label className={labelCls}>Heure de l'événement</label>
            <input type="time" value={form.heure_evenement} onChange={e => h('heure_evenement', e.target.value)} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Date actuelle</label>
            <input type="date" value={form.date_enlevement} onChange={e => h('date_enlevement', e.target.value)} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Type d'accident *</label>
            <select value={form.type_incident} onChange={e => h('type_incident', e.target.value)}
              className={`${inputCls} ${errors.type_incident ? 'border-red-500' : ''}`}>
              <option value="">Sélectionner…</option>
              {TYPES_ACCIDENT.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            {errors.type_incident && <p className="text-xs text-red-500 mt-0.5">{errors.type_incident}</p>}
          </div>

          {/* Correction 5 — Statut: 3 boutons toggle */}
          <div>
            <label className={labelCls}>Statut</label>
            <div className="flex gap-2 mt-1">
              {STATUTS.map(s => (
                <button key={s} type="button"
                  onClick={() => handleStatutChange(s)}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                    form.statut === s ? STATUT_COLORS[s] : 'border-border text-muted-foreground hover:bg-muted'
                  }`}>
                  {STATUT_LABELS[s]}
                </button>
              ))}
            </div>
            {form.statut === 'ferme' && form.ferme_par && (
              <p className="text-xs text-muted-foreground mt-1">
                Fermé par {form.ferme_par}{form.ferme_le ? ` le ${new Date(form.ferme_le).toLocaleDateString('fr-CA')}` : ''}
              </p>
            )}
          </div>

          {/* Type de déclaration */}
          <div className="md:col-span-3">
            <label className={labelCls}>Type de déclaration</label>
            <div className="flex gap-3 mt-1">
              {[{ v: 'a_declarer', label: 'À déclarer' }, { v: 'prive', label: 'Privé' }].map(opt => (
                <label key={opt.v} className="flex items-center gap-2 cursor-pointer text-sm">
                  <input type="radio" checked={form.declaration_type === opt.v}
                    onChange={() => h('declaration_type', opt.v)} className="accent-primary" />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>

          {/* Correction 7 — Description RichText complet (TiptapEditor = même que BT/ODCP) */}
          <div className="md:col-span-3">
            <label className={labelCls}>Description *</label>
            <TiptapEditor value={form.description} onChange={v => h('description', v)} rows={5}
              placeholder="Décrivez l'incident en détail…" />
            {errors.description && <p className="text-xs text-red-500 mt-0.5">{errors.description}</p>}
            {/* Correction 9 — PJ sous la description */}
            <div className="mt-3">
              <label className={labelCls}>Pièces jointes</label>
              <PiecesJointesModule value={form.pieces_jointes} onChange={v => h('pieces_jointes', v)} />
            </div>
          </div>
        </div>
      </Section>

      {/* SECTION 2 — Mesures préventives (Mathis: inclut Articles de référence + PJ) */}
      <Section icon={Shield} iconColor="text-blue-600" title="Mesures préventives">
        <div className="mt-2 space-y-4">
          <TiptapEditor value={form.mesures_preventives} onChange={v => h('mesures_preventives', v)} rows={5}
            placeholder="Décrivez les mesures préventives à mettre en place…" />
          <div>
            <label className={labelCls}>Articles référence (CSTC, LSST, RSST, EC)</label>
            <TiptapEditor value={form.articles_reference} onChange={v => h('articles_reference', v)} rows={4}
              placeholder="Ex: LSST art. 51, RSST art. 2.24.7…" />
          </div>
          <div>
            <label className={labelCls}>Pièces jointes</label>
            <PiecesJointesModule value={form.articles_reference_pj} onChange={v => h('articles_reference_pj', v)} />
          </div>
        </div>
      </Section>



      {/* SECTION — Enquête (Corrections 10, 11, 12) */}
      <Section icon={Search} iconColor="text-indigo-600" title="Enquête" defaultOpen={false}>
        <div className="mt-2 space-y-4">

          {/* Correction 10 — Danger: menu déroulant fixe (plus de RichText ni multiselect) */}
          <div>
            <label className={labelCls}>Danger</label>
            <select value={form.danger} onChange={e => h('danger', e.target.value)} className={inputCls}>
              <option value="">— Sélectionner —</option>
              {DANGER_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          {/* Correction 11 — Condition de travail: menu déroulant fixe */}
          <div>
            <label className={labelCls}>Condition de travail</label>
            <select value={form.condition_travail} onChange={e => h('condition_travail', e.target.value)} className={inputCls}>
              <option value="">— Sélectionner —</option>
              {CONDITION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          {/* Correction 12 — Comportement fautif: menu déroulant fixe */}
          <div>
            <label className={labelCls}>Comportement fautif</label>
            <select value={form.comportement_fautif} onChange={e => h('comportement_fautif', e.target.value)} className={inputCls}>
              <option value="">— Sélectionner —</option>
              {COMPORTEMENT_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          {/* Pièces jointes enquête */}
          <div>
            <label className={labelCls}>Pièces jointes enquête</label>
            <PiecesJointesModule value={form.enquete_pieces_jointes} onChange={v => h('enquete_pieces_jointes', v)} />
          </div>
        </div>
      </Section>

      {/* SECTION — Traitement médical */}
      <Section icon={Heart} iconColor="text-pink-600" title="Traitement médical" defaultOpen={false}>
        <div className="mt-2">
          <button type="button"
            onClick={() => h('traitement_requis', !form.traitement_requis)}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-lg border font-medium text-sm transition-colors ${form.traitement_requis ? 'bg-pink-50 border-pink-300 text-pink-700' : 'border-border text-muted-foreground hover:bg-muted'}`}>
            <span>Un traitement médical était requis</span>
            <span className={`px-2 py-0.5 rounded-full text-xs ${form.traitement_requis ? 'bg-pink-200 text-pink-800' : 'bg-gray-100 text-gray-500'}`}>
              {form.traitement_requis ? 'ON ✓' : 'OFF'}
            </span>
          </button>

          {form.traitement_requis && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Type de blessure</label>
                  <SmartMultiField
                    options={TYPE_BLESSURE_OPTIONS}
                    grouped={true}
                    selected={form.type_blessure}
                    onSelect={v => h('type_blessure', v)}
                    richValue="" onRichChange={() => {}}
                    placeholder="Rechercher un type de blessure…"
                    rtePlaceholder=""
                  />
                </div>
                <div>
                  <label className={labelCls}>Jours d'absence du travail</label>
                  <input type="number" min="0" value={form.jours_absence}
                    onChange={e => h('jours_absence', parseInt(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Date de retour au travail</label>
                  <input type="date" value={form.date_retour_travail}
                    onChange={e => h('date_retour_travail', e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Nom du fournisseur de traitement</label>
                  <input value={form.nom_fournisseur_traitement}
                    onChange={e => h('nom_fournisseur_traitement', e.target.value)}
                    placeholder="Nom et coordonnées du fournisseur…" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Traité aux urgences</label>
                  <YesNoToggle value={form.traite_urgences} onChange={v => h('traite_urgences', v)} />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Parties du corps affectées</label>
                  <SmartMultiField
                    options={PARTIES_CORPS_OPTIONS}
                    grouped={true}
                    selected={form.parties_corps_affectees}
                    onSelect={v => h('parties_corps_affectees', v)}
                    richValue="" onRichChange={() => {}}
                    placeholder="Rechercher une partie du corps…"
                    rtePlaceholder=""
                  />
                </div>
                <div>
                  <label className={labelCls}>Jours de travail restreint</label>
                  <input type="number" min="0" value={form.jours_travail_restreint}
                    onChange={e => h('jours_travail_restreint', parseInt(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Centre de traitement & adresse</label>
                  <input value={form.centre_traitement}
                    onChange={e => h('centre_traitement', e.target.value)}
                    placeholder="Nom du centre, adresse complète…" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Hospitalisé jusqu'au lendemain</label>
                  <YesNoToggle value={form.hospitalise} onChange={v => h('hospitalise', v)} />
                </div>
                {/* Correction 13 — Date de décès: toujours visible, optionnel */}
                <div>
                  <label className={labelCls}>Date de décès (optionnel)</label>
                  <input type="date" value={form.date_deces}
                    onChange={e => h('date_deces', e.target.value)} className={inputCls} />
                </div>
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* SECTION — Distribution */}
      <Section icon={Users} iconColor="text-teal-600" title="Distribution" defaultOpen={false}>
        <div className="mt-2 space-y-3">
          <div>
            <label className={labelCls}>Destinataires</label>
            <select
              onChange={e => {
                const v = e.target.value;
                if (v && !form.distribution_users.includes(v)) h('distribution_users', [...form.distribution_users, v]);
                e.target.value = '';
              }}
              className={inputCls}>
              <option value="">+ Ajouter un utilisateur…</option>
              {users.filter(u => !form.distribution_users.includes(u.email || u.id)).map(u => (
                <option key={u.id} value={u.email || u.id}>{u.full_name || u.email}</option>
              ))}
            </select>
            {form.distribution_users.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {form.distribution_users.map(uid => {
                  const u = users.find(x => (x.email || x.id) === uid);
                  return (
                    <span key={uid} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-medium border border-teal-200">
                      {u?.full_name || uid}
                      <button type="button" onClick={() => h('distribution_users', form.distribution_users.filter(x => x !== uid))}
                        className="hover:text-destructive"><Trash2 className="w-2.5 h-2.5" /></button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-sm">
            <input type="checkbox" checked={form.notifier_utilisateurs}
              onChange={e => h('notifier_utilisateurs', e.target.checked)} className="rounded" />
            Notifier les utilisateurs par courriel lors de l'enregistrement
          </label>
        </div>
      </Section>

      {/* SECTION — Signatures */}
      <div ref={sigSectionRef}>
        <Section icon={PenTool} iconColor="text-purple-600" title="Signatures sécurisées">
          <div className="mt-2">
            {errors.signature && <p className="text-xs text-red-500 mb-2">{errors.signature}</p>}
            <SignatureBlock
              signatures={signaturesSecurisees}
              onChange={setSignaturesSecurisees}
              isLocked={item?.is_locked === true}
              formData={form}
              currentUser={currentUser}
            />
          </div>
        </Section>
      </div>

      {/* SECTION — Statut formulaire */}
      <Section icon={FileText} iconColor="text-gray-600" title="Statut du formulaire" defaultOpen={false}>
        <div className="mt-2 space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            {statusFormulaire && (
              <span className={`px-3 py-1.5 rounded-full text-sm font-semibold ${statusFormulaire.color}`}>
                {statusFormulaire.label}
              </span>
            )}
            <select value={form.statut_formulaire} onChange={e => h('statut_formulaire', e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
              {STATUT_FORMULAIRE_OPTIONS.map(s => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>
      </Section>

      {/* SUBMIT */}
      <div className="pt-2 border-t border-border">
        <div className="flex gap-2 justify-end flex-wrap">
          <button type="button" onClick={onCancel}
            className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
            Annuler
          </button>
          <button type="submit"
            disabled={submitState === 'loading' || submitState === 'success'}
            className={`flex items-center gap-2 px-6 py-2.5 text-sm rounded-lg font-semibold transition-colors w-full sm:w-auto justify-center
              ${submitState === 'idle' ? 'bg-primary text-primary-foreground hover:bg-primary/90' : ''}
              ${submitState === 'loading' ? 'bg-primary/70 text-primary-foreground cursor-not-allowed' : ''}
              ${submitState === 'success' ? 'bg-green-600 text-white cursor-not-allowed' : ''}
              ${submitState === 'error' ? 'bg-red-600 text-white' : ''}
            `}>
            {submitState === 'idle' && <><Send className="w-4 h-4" /> Enregistrer</>}
            {submitState === 'loading' && <><Loader className="w-4 h-4 animate-spin" /> Enregistrement…</>}
            {submitState === 'success' && <><CheckCircle className="w-4 h-4" /> Formulaire enregistré</>}
            {submitState === 'error' && <><XCircle className="w-4 h-4" /> Erreur — Réessayer</>}
          </button>
        </div>
      </div>
    </form>
  );
}

// Combobox entreprise avec création inline
function EntrepriseCombobox({ value, items, onSelect, onCreate }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const filtered = (items || []).filter(o => (o.nom || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="relative">
      <input
        value={search || value || ''}
        onFocus={() => { setOpen(true); setSearch(''); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={e => { setSearch(e.target.value); setOpen(true); }}
        placeholder="Sélectionner ou créer…"
        className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
      />
      {open && (
        <div className="absolute z-50 top-full left-0 right-0 bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {filtered.map((opt, i) => (
            <button key={i} type="button"
              onMouseDown={() => { onSelect(opt); setSearch(''); setOpen(false); }}
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors">
              {opt.nom}
            </button>
          ))}
          {search && !filtered.some(o => o.nom === search) && (
            <button type="button"
              onMouseDown={() => { onCreate(search); setSearch(''); setOpen(false); }}
              className="w-full text-left px-3 py-2 text-sm text-primary hover:bg-primary/5 border-t border-border font-medium">
              + Créer "{search}"
            </button>
          )}
          {filtered.length === 0 && !search && (
            <p className="px-3 py-2 text-xs text-muted-foreground italic">Tapez pour rechercher ou créer</p>
          )}
        </div>
      )}
    </div>
  );
}