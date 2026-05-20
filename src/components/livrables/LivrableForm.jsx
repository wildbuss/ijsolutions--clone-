import React, { useState, useEffect } from 'react';
import {
  Plus, Trash2, X, FileText, Link, ClipboardList, Info,
  GitBranch, AlignLeft, BookOpen, PenTool, Users, Lock, Minus
} from 'lucide-react';
import TiptapEditor from '../shared/TiptapEditor';
import CollapsibleSection from '../shared/CollapsibleSection';
import PiecesJointesModule from '../shared/PiecesJointesModule';
import LieuDropdown from '../common/LieuDropdown';
import { base44 } from '@/api/base44Client';
import { useApp } from '@/lib/AppContext';
import { notify } from '../../lib/useNotifications';
import LinkedDocumentPicker from '../shared/LinkedDocumentPicker';
import ProjectSelect from '../common/ProjectSelect';
import DbLocaleDropdown from '../shared/DbLocaleDropdown';
import SignatureBlock from '../signature/SignatureBlock';
import StatutFormulaireModule from '../shared/StatutFormulaireModule';
import UserSelector from '../shared/UserSelector';
import {
  TYPES_LIVRABLE, STATUTS_LIVRABLE, STATUT_LIVRABLE_LABELS,
  ETATS_LIVRABLE, ETAT_LIVRABLE_LABELS,
  REPONSES_ATTENTE, REPONSE_ATTENTE_LABELS,
  VERIFICATION_SOUS_SECTIONS_AI, VERIFICATION_SOUS_SECTIONS_AL, VERIFICATION_SOUS_SECTIONS_AP,
} from '../../lib/livrable-constants';
import LivrableFluxTravail from './LivrableFluxTravail';
import { sanitizeForm } from '../../lib/sanitizeForm';
// RETIRÉ DU FORMULAIRE LIVRABLE — Conservé pour intégration future
// import VerificationInjection from './VerificationInjection';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

// ── Combobox avec création inline ──
function CreatableCombobox({ value, items, displayKey = 'nom', onSelect, onCreate, placeholder }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const filtered = (items || []).filter(o =>
    (o[displayKey] || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative">
      <input
        value={search || value || ''}
        onFocus={() => { setOpen(true); setSearch(''); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={e => { setSearch(e.target.value); setOpen(true); }}
        placeholder={placeholder}
        className={inputCls}
      />
      {open && (
        <div className="absolute z-50 top-full left-0 right-0 bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {filtered.map((opt, i) => (
            <button key={i} type="button"
              onMouseDown={() => { onSelect(opt); setSearch(''); setOpen(false); }}
              className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors">
              {opt[displayKey]}
            </button>
          ))}
          {search && !filtered.some(o => o[displayKey] === search) && (
            <button type="button"
              onMouseDown={() => { onCreate(search); setSearch(''); setOpen(false); }}
              className="w-full text-left px-3 py-2 text-sm text-primary hover:bg-primary/5 border-t border-border font-medium">
              + Créer "{search}"
            </button>
          )}
          {filtered.length === 0 && !search && (
            <p className="px-3 py-2 text-xs text-muted-foreground italic">Aucune entrée — tapez pour créer</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Distribution selector ──
function DistributionSelector({ selected = [], onChange, users }) {
  const add = (email) => { if (email && !selected.includes(email)) onChange([...selected, email]); };
  const remove = (email) => onChange(selected.filter(e => e !== email));
  return (
    <div>
      <select onChange={e => { add(e.target.value); e.target.value = ''; }} defaultValue="" className={inputCls}>
        <option value="">Ajouter un destinataire…</option>
        {users.filter(u => !selected.includes(u.email)).map(u => (
          <option key={u.id} value={u.email}>{u.full_name || u.email} ({u.email})</option>
        ))}
      </select>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {selected.map(email => {
            const u = users.find(x => x.email === email);
            return (
              <span key={email} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium border border-primary/20">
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
function FluxTravailItem({ 
  flux, 
  onUpdate, 
  onRemove,
  typesLivrable,
  showRemoveButton = true
}) {
  const STATUT_COLORS = {
    a_faire: 'bg-gray-100 text-gray-600',
    en_cours: 'bg-blue-100 text-blue-700',
    termine: 'bg-green-100 text-green-700',
  };
  const STATUT_LABELS = { a_faire: 'À faire', en_cours: 'En cours', termine: 'Terminé' };

  const handleTypeSelect = (typeObj) => {
    onUpdate('type_livrable_id', typeObj.id);
    const etapes = (typeObj.etapes_defaut || []).map(e => ({
      ...e,
      id: e.id || `e${Date.now()}_${Math.random()}`
    }));
    onUpdate('etapes', etapes);
  };

  const updateEtape = (i, field, value) => {
    const arr = [...(flux.etapes || [])];
    arr[i] = { ...arr[i], [field]: value };
    onUpdate('etapes', arr);
  };

  const addEtape = () => {
    const newEtape = {
      id: `e${Date.now()}_${Math.random()}`,
      nom: '',
      statut: 'a_faire',
      description: '',
      pieces_jointes: []
    };
    onUpdate('etapes', [...(flux.etapes || []), newEtape]);
  };

  const removeEtape = (i) => {
    onUpdate('etapes', (flux.etapes || []).filter((_, idx) => idx !== i));
  };

  return (
    <div className="bg-muted/20 rounded-lg p-4 space-y-4 border border-border">
      {/* Header avec bouton supprimer */}
      {showRemoveButton && (
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <h4 className="text-sm font-medium text-foreground">Flux de travail</h4>
          <button
            type="button"
            onClick={onRemove}
            className="p-1.5 rounded hover:bg-destructive/10 text-destructive"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <p className="text-xs text-muted-foreground italic">Non imprimé dans le PDF.</p>
{/* Nom */}
<div>
  <label className={labelCls}>Nom</label>
  <input 
    value={flux.nom || ''} 
    onChange={e => onUpdate('nom', e.target.value)}
    placeholder="Nom du flux…" 
    className={inputCls} 
  />
</div>

{/* Type de livrable (flux) */}
<div>
  <label className={labelCls}>Type de livrable (flux)</label>
  <select
    value={flux.type_livrable_id || ''}
    onChange={e => {
      const selected = typesLivrable.find(t => t.id === e.target.value);
      if (selected) handleTypeSelect(selected);
    }}
    className={inputCls}
  >
    <option value="">— Sélectionner un type —</option>
    {typesLivrable.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
  </select>
</div>

{/* Réponse + dates sur une ligne */}
<div className="grid grid-cols-1 md:grid-cols-3 gap-3">
  <div>
    <label className={labelCls}>Réponse</label>
    <select
      value={flux.reponse || 'en_attente'}
      onChange={e => onUpdate('reponse', e.target.value)}
      className={inputCls}
    >
      <option value="en_attente">En attente</option>
      <option value="finaliser">Finaliser</option>
    </select>
  </div>

  <div>
    <label className={labelCls}>Date d'envoi</label>
    <input
      type="date"
      value={flux.date_envoi || ''}
      onChange={e => onUpdate('date_envoi', e.target.value)}
      className={inputCls}
    />
  </div>

  <div>
    <label className={labelCls}>Date d'échéance</label>
    <input
      type="date"
      value={flux.date_echeance || ''}
      onChange={e => onUpdate('date_echeance', e.target.value)}
      className={inputCls}
    />
  </div>
</div>

{/* Étapes du flux */}
<div className="space-y-3">
  <div className="flex items-center justify-between">
    <label className={labelCls}>Étapes du flux</label>
    <button
      type="button"
      onClick={addEtape}
      className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 transition-colors"
    >
      <Plus className="w-3 h-3" /> Ajouter une étape
    </button>
  </div>

  {(flux.etapes || []).map((etape, i) => (
    <div key={etape.id || i} className="bg-muted/30 rounded-lg p-4 space-y-3 border border-border">
      <div className="flex items-center gap-3">
        <input
          value={etape.nom || ''}
          onChange={e => updateEtape(i, 'nom', e.target.value)}
          placeholder={`Nom de l'étape ${i + 1}`}
          className={`${inputCls} flex-1`}
        />
        <button
          type="button"
          onClick={() => removeEtape(i)}
          className="p-1.5 rounded hover:bg-destructive/10 text-destructive flex-shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex gap-1.5">
        {Object.entries(STATUT_LABELS).map(([val, lbl]) => (
          <button
            key={val}
            type="button"
            onClick={() => updateEtape(i, 'statut', val)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
              etape.statut === val ? STATUT_COLORS[val] : 'bg-muted text-muted-foreground hover:bg-muted/70'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div>
        <label className={labelCls}>Description</label>
        <TiptapEditor
          value={etape.description || ''}
          onChange={v => updateEtape(i, 'description', v)}
          rows={3}
          placeholder="Description de l'étape…"
        />
      </div>

      <div>
        <label className={labelCls}>Pièces jointes</label>
        <PiecesJointesModule
          value={etape.pieces_jointes || []}
          onChange={v => updateEtape(i, 'pieces_jointes', v)}
        />
      </div>
    </div>
  ))}

  {(flux.etapes || []).length === 0 && (
    <p className="text-xs text-muted-foreground italic text-center py-4">
      Aucune étape — cliquez sur "Ajouter une étape" pour créer
    </p>
  )}
</div>

{/* Commentaire avec formatage + PJ */}
<div>
  <label className={labelCls}>Commentaire</label>
  <TiptapEditor
    value={flux.commentaire || ''}
    onChange={v => onUpdate('commentaire', v)}
    rows={3}
    placeholder="Commentaire sur le flux…"
  />
  <div className="mt-2">
    <label className={labelCls}>Pièces jointes (commentaire)</label>
    <PiecesJointesModule
      value={flux.commentaire_attachments || []}
      onChange={v => onUpdate('commentaire_attachments', v)}
    />
  </div>
    </div>
      </div>
  );
}

// ── Composant principal ──
export default function LivrableForm({ livrable, projets, projetIdFixed, dbLocale, allBTs = [], allODCPs = [], onSave, onCancel, t }) {
  const { users, currentUser } = useApp();
  const [saving, setSaving] = useState(false);
  const [numError, setNumError] = useState('');
  const [entrepreneurs, setEntrepreneurs] = useState([]);
  const [typesLivrable, setTypesLivrable] = useState([]);
  const [signaturesSecurisees, setSignaturesSecurisees] = useState(livrable?.signatures_securisees || []);

        // Helpers flux_travail
  const createEmptyEtape = () => ({
  id: `e${Date.now()}_${Math.random()}`,
  nom: '',
  statut: 'a_faire',
  description: '',
  pieces_jointes: [],
  });

  const createEmptyFlux = () => ({
  id: `flux_${Date.now()}_${Math.random()}`,
  nom: '',
  type_livrable_id: '',
  reponse: 'en_attente',
  date_envoi: '',
  date_echeance: '',
  commentaire: '',
  commentaire_attachments: [],
  etapes: [],
  });
  // Charger entrepreneurs et types livrable
  useEffect(() => {
    Promise.all([
      base44.entities.EntrepreneurResponsable.list('nom', 200).catch(() => []),
      base44.entities.TypeLivrable.list('nom', 200).catch(() => []),
    ]).then(([e, t]) => {
      setEntrepreneurs(e.filter(x => x.actif !== false));
      setTypesLivrable(t.filter(x => x.actif !== false));
    });
  }, []);

  // FIX: charger données complètes depuis DB à l'ouverture (filter() tronque les JSON lourds)
  const _dbLoadedRef = React.useRef(false);
  useEffect(() => {
    if (!livrable?.id || _dbLoadedRef.current) return;
    _dbLoadedRef.current = true;
    base44.entities.Livrable.get(livrable.id).then(full => {
      if (!full) return;
      if (full.signatures_securisees?.length) setSignaturesSecurisees(full.signatures_securisees);
      setForm(f => ({
        ...f,
        projet_id:                    full.projet_id                    ?? f.projet_id,
        projet_nom:                   full.projet_nom                   ?? f.projet_nom,
        numero_projet:                full.numero_projet                ?? f.numero_projet,
        revision:                     full.revision                     ?? f.revision,
        titre:                        full.titre                        ?? f.titre,
        statut:                       full.statut                       ?? f.statut,
        etat:                         full.etat                         ?? f.etat,
        reponse_attente:              full.reponse_attente              ?? f.reponse_attente,
        type_livrable:                full.type_livrable                ?? f.type_livrable,
        numero:                       full.numero                       ?? f.numero,
        numero_revision:              full.numero_revision              ?? f.numero_revision,
        contrat:                      full.contrat                      ?? f.contrat,
        date_echeance:                full.date_echeance                ?? f.date_echeance,
        date_soumission:              full.date_soumission              ?? f.date_soumission,
        date_soumettre_avant:         full.date_soumettre_avant         ?? f.date_soumettre_avant,
        date_reception:               full.date_reception               ?? f.date_reception,
        heure_soumission:             full.heure_soumission             ?? f.heure_soumission,
        heure_envoi:                  full.heure_envoi                  ?? f.heure_envoi,
        heure_reception_reponse:      full.heure_reception_reponse      ?? f.heure_reception_reponse,
        entrepreneur_responsable_id:  full.entrepreneur_responsable_id  ?? f.entrepreneur_responsable_id,
        entrepreneur_responsable_nom: full.entrepreneur_responsable_nom ?? f.entrepreneur_responsable_nom,
        charge_projet:                full.charge_projet                ?? f.charge_projet,
        recu_de_user_id:              full.recu_de_user_id              ?? f.recu_de_user_id,
        recu_de_user_name:            full.recu_de_user_name            ?? f.recu_de_user_name,
        lieu_nom:                     full.lieu_nom                     ?? f.lieu_nom,
        prive:                        full.prive                        ?? f.prive,
        // Champs spécifiques par type
        numero_mtq:                   full.numero_mtq                   ?? f.numero_mtq,
        numero_dmt:                   full.numero_dmt                   ?? f.numero_dmt,
        numero_qrt:                   full.numero_qrt                   ?? f.numero_qrt,
        numero_dossier:               full.numero_dossier               ?? f.numero_dossier,
        tension_notice:               full.tension_notice               ?? f.tension_notice,
        resistance_coulis:            full.resistance_coulis            ?? f.resistance_coulis,
        tension_recherchee:           full.tension_recherchee           ?? f.tension_recherchee,
        date_prevu_at:                full.date_prevu_at                ?? f.date_prevu_at,
        heure_prevu_at:               full.heure_prevu_at               ?? f.heure_prevu_at,
        verifications_tensionnement:  full.verifications_tensionnement  ?? f.verifications_tensionnement,
        constats_representant_at:     full.constats_representant_at     ?? f.constats_representant_at,
        recu_superviseur_interlag:    full.recu_superviseur_interlag    ?? f.recu_superviseur_interlag,
        date_recu_superviseur:        full.date_recu_superviseur        ?? f.date_recu_superviseur,
        autorisation_tensionner:      full.autorisation_tensionner      ?? f.autorisation_tensionner,
        representant_surveillant:     full.representant_surveillant     ?? f.representant_surveillant,
        date_representant_surveillant:full.date_representant_surveillant ?? f.date_representant_surveillant,
        concreting_notice:            full.concreting_notice            ?? f.concreting_notice,
        volume_approximatif:          full.volume_approximatif          ?? f.volume_approximatif,
        bris_cylindre:                full.bris_cylindre                ?? f.bris_cylindre,
        formule_melange:              full.formule_melange              ?? f.formule_melange,
        date_prevue:                  full.date_prevue                  ?? f.date_prevue,
        heure_prevue:                 full.heure_prevue                 ?? f.heure_prevue,
        verifications_avant_coulee:   full.verifications_avant_coulee   ?? f.verifications_avant_coulee,
        constats_representant_ab:     full.constats_representant_ab     ?? f.constats_representant_ab,
        autorisation_betonnage:       full.autorisation_betonnage       ?? f.autorisation_betonnage,
        injection_notice:             full.injection_notice             ?? f.injection_notice,
        quantite_approximative:       full.quantite_approximative       ?? f.quantite_approximative,
        verifications_avant_injection:full.verifications_avant_injection ?? f.verifications_avant_injection,
        constats_representant_ai:     full.constats_representant_ai     ?? f.constats_representant_ai,
        autorisation_injection:       full.autorisation_injection       ?? f.autorisation_injection,
        laboratory_notice:            full.laboratory_notice            ?? f.laboratory_notice,
        constats_representant_al:     full.constats_representant_al     ?? f.constats_representant_al,
        autorisation_proceder:        full.autorisation_proceder        ?? f.autorisation_proceder,
        paving_notice:                full.paving_notice                ?? f.paving_notice,
        formule_enrobe:               full.formule_enrobe               ?? f.formule_enrobe,
        epaisseur:                    full.epaisseur                    ?? f.epaisseur,
        superficie:                   full.superficie                   ?? f.superficie,
        verifications_avant_travaux:  full.verifications_avant_travaux  ?? f.verifications_avant_travaux,
        constats_representant_ap:     full.constats_representant_ap     ?? f.constats_representant_ap,
        autorisation_paver:           full.autorisation_paver           ?? f.autorisation_paver,
        description_justification:    full.description_justification    ?? f.description_justification,
        modification_proposee:        full.modification_proposee        ?? f.modification_proposee,
        incidence_echeancier:         full.incidence_echeancier         ?? f.incidence_echeancier,
        incidence_couts:              full.incidence_couts              ?? f.incidence_couts,
        analyse_dmt:                  full.analyse_dmt                  ?? f.analyse_dmt,
        recommandations:              full.recommandations              ?? f.recommandations,
        objet_dmt:                    full.objet_dmt                    ?? f.objet_dmt,
        description_question:         full.description_question         ?? f.description_question,
        recommandations_qrt:          full.recommandations_qrt          ?? f.recommandations_qrt,
        // Arrays / objets
        flux_travail:                 full.flux_travail?.length > 0 ? full.flux_travail : f.flux_travail,
        flux_travail_v2:              full.flux_travail_v2              ?? f.flux_travail_v2,
        distribution:                 full.distribution                 ?? f.distribution,
        descriptions:                 full.descriptions                 ?? f.descriptions,
        description_attachments:      full.description_attachments      ?? f.description_attachments,
        dessins_lies:                 full.dessins_lies                 ?? f.dessins_lies,
        pieces_jointes:               full.pieces_jointes               ?? f.pieces_jointes,
        references_texte:             full.references_texte             ?? f.references_texte,
        references_attachments:       full.references_attachments       ?? f.references_attachments,
        statut_formulaire:            full.statut_formulaire            ?? f.statut_formulaire,
        signatures_securisees:        full.signatures_securisees        ?? f.signatures_securisees,
      }));
    }).catch(() => {});
  }, [livrable?.id]);

  const [form, setForm] = useState({
    projet_id: livrable?.projet_id || projetIdFixed || '',
    numero_projet: livrable?.numero_projet || '',
    numero: livrable?.numero || '',
    numero_revision: livrable?.numero_revision || 'L-001',
    titre: livrable?.titre || '',
    type_livrable: livrable?.type_livrable || '',
    statut: livrable?.statut || 'approuve',
    etat: livrable?.etat || 'initie',
    reponse_attente: livrable?.reponse_attente || 'en_attente',
    charge_projet: livrable?.charge_projet || '',
    recu_de_user_id: livrable?.recu_de_user_id || '',
    recu_de_user_name: livrable?.recu_de_user_name || '',
    entrepreneur_responsable_id: livrable?.entrepreneur_responsable_id || '',
    entrepreneur_responsable_nom: livrable?.entrepreneur_responsable_nom || '',
    created_by: livrable?.created_by || '',
    created_by_name: livrable?.created_by_name || '',
    gestionnaire_livrable_id: livrable?.gestionnaire_livrable_id || '',
    gestionnaire_livrable_name: livrable?.gestionnaire_livrable_name || '',
    heure_envoi: livrable?.heure_envoi || '',
    heure_reception_reponse: livrable?.heure_reception_reponse || '',
    prive: livrable?.prive || false,
    lieu_id: livrable?.lieu_id || '',
    lieu_nom: livrable?.lieu_nom || '',
    emplacement_id: livrable?.emplacement_id || '',
    contrat: livrable?.contrat || '',
    date_echeance: livrable?.date_echeance || '',
    date_soumission: livrable?.date_soumission || '',
    date_soumettre_avant: livrable?.date_soumettre_avant || livrable?.soumettre_avant || '',
    date_reception: livrable?.date_reception || '',
    heure_soumission: livrable?.heure_soumission || '',
    flux_travail: livrable?.flux_travail?.length > 0
      ? livrable.flux_travail
      : [createEmptyFlux()],
    flux_travail_v2: livrable?.flux_travail_v2 || {},
    statut_formulaire: livrable?.statut_formulaire || 
      'brouillon',
    signatures_securisees: livrable?.signatures_securisees || [],
    distribution: livrable?.distribution || [],    descriptions: livrable?.descriptions || [],
    description_attachments: livrable?.description_attachments || 
      [],
    dessins_lies: livrable?.dessins_lies || [],
    numero_mtq: livrable?.numero_mtq || '',
    numero_dmt: livrable?.numero_dmt || '',
    numero_qrt: livrable?.numero_qrt || '',
    numero_dossier: livrable?.numero_dossier || '',
    // Champs AT — Avis de tensionnement
    tension_notice: livrable?.tension_notice || '',
    resistance_coulis: livrable?.resistance_coulis || '',
    tension_recherchee: livrable?.tension_recherchee || '',
    date_prevu_at: livrable?.date_prevu_at || '',
    heure_prevu_at: livrable?.heure_prevu_at || '',
    verifications_tensionnement: livrable?.verifications_tensionnement || {},
    constats_representant_at: livrable?.constats_representant_at || '',
    recu_superviseur_interlag: Array.isArray(livrable?.recu_superviseur_interlag) ? livrable.recu_superviseur_interlag : (livrable?.recu_superviseur_interlag ? [livrable.recu_superviseur_interlag] : []),
    date_recu_superviseur: livrable?.date_recu_superviseur || '',
    autorisation_tensionner: livrable?.autorisation_tensionner || '',
    representant_surveillant: Array.isArray(livrable?.representant_surveillant) ? livrable.representant_surveillant : (livrable?.representant_surveillant ? [livrable.representant_surveillant] : []),
    date_representant_surveillant: livrable?.date_representant_surveillant || '',
    // Champs AB — Avis de bétonnage
    concreting_notice: livrable?.concreting_notice || '',
    volume_approximatif: livrable?.volume_approximatif || '',
    bris_cylindre: livrable?.bris_cylindre || '',
    formule_melange: livrable?.formule_melange || '',
    date_prevue: livrable?.date_prevue || '',
    heure_prevue: livrable?.heure_prevue || '',
    verifications_avant_coulee: livrable?.verifications_avant_coulee || {},
    constats_representant_ab: livrable?.constats_representant_ab || '',
    autorisation_betonnage: livrable?.autorisation_betonnage || '',
    // Champs AI — Avis injection
    injection_notice: livrable?.injection_notice || '',
    quantite_approximative: livrable?.quantite_approximative || '',
    verifications_avant_injection: livrable?.verifications_avant_injection || {},
    constats_representant_ai: livrable?.constats_representant_ai || '',
    autorisation_injection: livrable?.autorisation_injection || '',
    // Champs AL — Avis laboratoire
    laboratory_notice: livrable?.laboratory_notice || '',
    constats_representant_al: livrable?.constats_representant_al || '',
    autorisation_proceder: livrable?.autorisation_proceder || '',
    // Champs AP — Avis pavage
    paving_notice: livrable?.paving_notice || '',
    formule_enrobe: livrable?.formule_enrobe || '',
    epaisseur: livrable?.epaisseur || '',
    superficie: livrable?.superficie || '',
    verifications_avant_travaux: livrable?.verifications_avant_travaux || {},
    constats_representant_ap: livrable?.constats_representant_ap || '',
    autorisation_paver: livrable?.autorisation_paver || '',
    // Champs DMT — Demande modification technique
    demandeur_dmt: Array.isArray(livrable?.demandeur_dmt) ? livrable.demandeur_dmt : (livrable?.demandeur_dmt ? [livrable.demandeur_dmt] : []),
    nom_surveillant: livrable?.nom_surveillant || '',
    date_dmt: livrable?.date_dmt || '',
    description_justification: livrable?.description_justification || '',
    nom_demandeur_dmt: livrable?.nom_demandeur_dmt || livrable?.nom_demandeur || '',
    objet_dmt: livrable?.objet_dmt || '',
    modification_proposee: livrable?.modification_proposee || '',
    incidence_echeancier: livrable?.incidence_echeancier === true || livrable?.incidence_echeancier === 'true' ? true : false,
    incidence_couts: livrable?.incidence_couts === true || livrable?.incidence_couts === 'true' ? true : false,
    date_reponse_requise: livrable?.date_reponse_requise || '',
    date_transmission: livrable?.date_transmission || '',
    heure_transmission: livrable?.heure_transmission || '',
    analyse_dmt: Array.isArray(livrable?.analyse_dmt) ? livrable.analyse_dmt : (livrable?.analyse_dmt ? [livrable.analyse_dmt] : []),
    recommandations: livrable?.recommandations || '',
    date_retour_entrepreneur: livrable?.date_retour_entrepreneur || '',
    heure_retour: livrable?.heure_retour || '',
    // Champs QRT — Question technique
    demandeur_qrt: Array.isArray(livrable?.demandeur_qrt) ? livrable.demandeur_qrt : (livrable?.demandeur_qrt ? [livrable.demandeur_qrt] : []),
    nom_surveillant_qrt: livrable?.nom_surveillant_qrt || '',
    objet_qrt: livrable?.objet_qrt || '',
    date_qrt: livrable?.date_qrt || '',
    description_question: livrable?.description_question || '',
    incidence_echeancier_qrt: livrable?.incidence_echeancier_qrt === true || livrable?.incidence_echeancier_qrt === 'true' ? true : false,
    incidence_couts_qrt: livrable?.incidence_couts_qrt === true || livrable?.incidence_couts_qrt === 'true' ? true : false,
    date_reponse_requise_qrt: livrable?.date_reponse_requise_qrt || '',
    recommandations_qrt: livrable?.recommandations_qrt || '',
    date_retour_qrt: livrable?.date_retour_qrt || '',
    heure_retour_qrt: livrable?.heure_retour_qrt || '',
    demandeur_qrt: livrable?.demandeur_qrt || '',
    // verification_injection conservé en DB mais non affiché
    verification_injection: livrable?.verification_injection || {},
    pieces_jointes: livrable?.pieces_jointes || [],
    references_texte: livrable?.references_texte || livrable?.notes || '',
    references_attachments: livrable?.references_attachments || [],
    notes: livrable?.notes || '',
  });
  const [linkedBtId, setLinkedBtId]     = useState(livrable?.linked_bt_id || '');
  const [linkedOdcpId, setLinkedOdcpId] = useState(livrable?.linked_odcp_id || '');
const handle = (k, v) => setForm(f => ({ ...f, [k]: v }));

// Gestion des flux multiples
const addFlux = () => {
  handle('flux_travail', [...form.flux_travail, createEmptyFlux()]);
};
      
const updateFlux = (index, field, value) => {
  const arr = [...form.flux_travail];
  arr[index] = { ...arr[index], [field]: value };
  handle('flux_travail', arr);
};

const removeFlux = (index) => {
  handle('flux_travail', form.flux_travail.filter((_, i) => i !== index));
}; 
      
      // Auto-remplir créé par
  useEffect(() => {
    if (currentUser && !form.created_by) {
      setForm(f => ({
        ...f,
        created_by: currentUser.id || currentUser.email,
        created_by_name: currentUser.full_name || currentUser.email,
      }));
    }
  }, [currentUser]);

  // Auto-remplir gestionnaire depuis projet sélectionné
  useEffect(() => {
    if (form.charge_projet) {
      const u = users.find(u => u.id === form.charge_projet);
      if (u) setForm(f => ({ ...f, gestionnaire_livrable_id: u.id, gestionnaire_livrable_name: u.full_name || u.email }));
    }
  }, [form.charge_projet, users]);

  // Auto-numérotation par type
  useEffect(() => {
    if (livrable?.id) return;
    const prefix = form.type_livrable || 'L';
    base44.entities.Livrable.list('-created_date', 500).then(existing => {
      const nums = existing
        .filter(l => (l.type_livrable || 'L') === prefix || (!l.type_livrable && prefix === 'L'))
        .map(l => {
          const m = (l.numero || '').match(new RegExp(`^${prefix}-(\\d+)$`));
          return m ? parseInt(m[1]) : 0;
        });
      const next = (Math.max(0, ...nums) + 1).toString().padStart(6, '0');
      const n = `${prefix}-${next}`;
           setForm(f => ({ ...f, numero: n }));
      // MTQ indépendant par type (AT, AB, AI, AL, AP — chaque type a sa propre séquence)
      if (['AT', 'AB', 'AI', 'AL', 'AP'].includes(prefix)) {
        const mtqNums = existing
          .filter(l => l.type_livrable === prefix && l.numero_mtq)
          .map(l => { const m = (l.numero_mtq || '').match(/MTQ-(\d+)/); return m ? parseInt(m[1]) : 0; });
        const nextMtq = (Math.max(0, ...mtqNums) + 1).toString().padStart(6, '0');
        setForm(f => ({ ...f, numero_mtq: `MTQ-${nextMtq}` }));
      }
      if (prefix === 'DMT') {
        const dmtNums = existing.filter(l => l.numero_dmt).map(l => { const m = (l.numero_dmt || '').match(/DMT-(\d+)/); return m ? parseInt(m[1]) : 0; });
        const nextDmt = (Math.max(0, ...dmtNums) + 1).toString().padStart(6, '0');
        // Numéro dossier partagé DMT/QRT uniquement
        const dossierNums = existing.filter(l => (l.type_livrable === 'DMT' || l.type_livrable === 'QRT') && l.numero_dossier)
          .map(l => { const m = (l.numero_dossier || '').match(/D-(\d+)/); return m ? parseInt(m[1]) : 0; });
        const nextDossier = (Math.max(0, ...dossierNums) + 1).toString().padStart(4, '0');
        setForm(f => ({ ...f, numero_dmt: `DMT-${nextDmt}`, numero_dossier: `D-000-000-${nextDossier}` })); // Format: D-000-000-{seq}
      }
      if (prefix === 'QRT') {
        const qrtNums = existing.filter(l => l.numero_qrt).map(l => { const m = (l.numero_qrt || '').match(/QRT-(\d+)/); return m ? parseInt(m[1]) : 0; });
        const nextQrt = (Math.max(0, ...qrtNums) + 1).toString().padStart(4, '0');
        const nd = (existing.filter(l => l.numero_dossier).length + 1).toString().padStart(4, '0');
        setForm(f => ({ ...f, numero_qrt: `QRT-${nextQrt}`, numero_dossier: `D-000-000-${nd}` })); // Format: D-000-000-{seq}
      }

      // Auto-incrémenter numéro_revision avec le même préfixe que le type
      const revPrefix = prefix; // AB, DMT, QRT, L, AI, AP, AL…
      const revNums = existing
        .filter(l => (l.type_livrable || 'L') === prefix || (!l.type_livrable && prefix === 'L'))
        .map(l => {
          const rev = typeof l.numero_revision === 'string' ? l.numero_revision : String(l.numero_revision || '');
          const m = rev.match(new RegExp(`^${revPrefix}-(\\d+)$`));
          return m ? parseInt(m[1]) : 0;
        });
      const nextRev = (Math.max(0, ...revNums) + 1).toString().padStart(4, '0');
      setForm(f => ({ ...f, numero_revision: `${revPrefix}-${nextRev}` }));
    });
  }, [form.type_livrable]);

  const handleProjetChange = (id, displayName, numero) => {
    setForm(f => ({ ...f, projet_id: id, numero_projet: numero || '' }));
  };

  // Numéro de révision [−][+] — préfixe = type de livrable
  const changeRevision = (delta) => {
    const revPrefix = form.type_livrable || 'L';
    const currentRev = form.numero_revision || `${revPrefix}-001`;
    const m = currentRev.match(/^[^-]+-(\d+)$/);
    const current = m ? parseInt(m[1]) : 1;
    const next = Math.max(1, current + delta);
    handle('numero_revision', `${revPrefix}-${next.toString().padStart(4, '0')}`);
  };

  // Descriptions
  const addDesc = () => handle('descriptions', [...form.descriptions, { id: Date.now().toString(), titre: '', contenu_html: '' }]);
  const updateDesc = (i, k, v) => { const arr = [...form.descriptions]; arr[i] = { ...arr[i], [k]: v }; handle('descriptions', arr); };
  const removeDesc = (i) => handle('descriptions', form.descriptions.filter((_, idx) => idx !== i));

  // Dessins liés
  const addDessin = () => handle('dessins_lies', [...form.dessins_lies, { label: '', url: '' }]);
  const updateDessin = (i, k, v) => { const arr = [...form.dessins_lies]; arr[i] = { ...arr[i], [k]: v }; handle('dessins_lies', arr); };
  const removeDessin = (i) => handle('dessins_lies', form.dessins_lies.filter((_, idx) => idx !== i));

  // Entrepreneur responsable — créer en DB si nouveau
  const handleEntrepreneurSelect = (opt) => {
    handle('entrepreneur_responsable_id', opt.id);
    handle('entrepreneur_responsable_nom', opt.nom);
  };
  const handleEntrepreneurCreate = async (nom) => {
    const created = await base44.entities.EntrepreneurResponsable.create({ nom, actif: true });
    setEntrepreneurs(prev => [...prev, created]);
    handle('entrepreneur_responsable_id', created.id);
    handle('entrepreneur_responsable_nom', nom);
    notify(`Entrepreneur "${nom}" créé.`, 'success');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!livrable?.id) {
      const existing = await base44.entities.Livrable.list('-created_date', 500);
      const duplicate = existing.find(l => l.numero === form.numero && l.id !== livrable?.id);
      if (duplicate) { setNumError('Ce numéro existe déjà.'); return; }
    }
    setSaving(true);
    await onSave(sanitizeForm({ ...form, linked_bt_id: linkedBtId || '', linked_odcp_id: linkedOdcpId || '' }));
    setSaving(false);
  };

  const isAT  = form.type_livrable === 'AT';
  const isAB  = form.type_livrable === 'AB';
  const isAI  = form.type_livrable === 'AI';
  const isAL  = form.type_livrable === 'AL';
  const isAP  = form.type_livrable === 'AP';
  const isDMT = form.type_livrable === 'DMT';
  const isQRT = form.type_livrable === 'QRT';
  const hasMTQ = isAT || isAB || isAI || isAL || isAP;

  return (
    <form onSubmit={submit} className="space-y-4">

      {/* [0] FLUX DE TRAVAIL — en haut */}
      <CollapsibleSection title="Flux de travail (non imprimé)" defaultOpen={false} icon={GitBranch} iconColor="text-indigo-600">
        <div className="mt-2">
          <LivrableFluxTravail
            value={form.flux_travail_v2 || {}}
            onChange={v => handle('flux_travail_v2', v)}
            isLocked={false}
          />
        </div>
      </CollapsibleSection>

      {/* [1] INFORMATIONS GÉNÉRALES */}
      <CollapsibleSection title="Informations générales" defaultOpen={true} icon={ClipboardList} iconColor="text-blue-600">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
          {!projetIdFixed && (
            <div className="md:col-span-2">
              <label className={labelCls}>Projet *</label>
              <ProjectSelect value={form.projet_id} onChange={handleProjetChange} />
            </div>
          )}
          {!projetIdFixed && form.numero_projet && (
            <div>
              <label className={labelCls}>N° de projet</label>
              <input value={form.numero_projet} readOnly className={`${inputCls} bg-muted cursor-not-allowed text-muted-foreground`} />
            </div>
          )}

          <div className="md:col-span-3">
            <label className={labelCls}>Titre *</label>
            <TiptapEditor required value={form.titre} onChange={v => handle('titre', v)} rows={2} placeholder="Titre du livrable…" />
          </div>

          <div>
            <label className={labelCls}>Type de livrable</label>
            <select value={form.type_livrable} onChange={e => handle('type_livrable', e.target.value)} className={inputCls}>
              <option value="">— Sélectionner —</option>
              {TYPES_LIVRABLE.map(ty => <option key={ty} value={ty}>{ty}</option>)}
            </select>
          </div>

          {/* N° de révision du livrable — incrément sécurisé [−][+] */}
          <div>
            <label className={labelCls}>N° de révision du livrable</label>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => changeRevision(-1)}
                className="w-8 h-9 flex items-center justify-center rounded-lg border border-border hover:bg-muted text-muted-foreground flex-shrink-0">
                <Minus className="w-3 h-3" />
              </button>
              <div className="flex-1 relative">
                <input
                  value={form.numero_revision}
                  readOnly
                  className={`${inputCls} text-center font-mono bg-muted cursor-not-allowed`}
                />
              </div>
              <button type="button" onClick={() => changeRevision(1)}
                className="w-8 h-9 flex items-center justify-center rounded-lg border border-border hover:bg-muted text-muted-foreground flex-shrink-0">
                <Plus className="w-3 h-3" />
              </button>
            </div>
            {numError && <p className="text-xs text-destructive mt-1">{numError}</p>}
          </div>

          <div>
            <label className={labelCls}>Statut</label>
            <select value={form.statut} onChange={e => handle('statut', e.target.value)} className={inputCls}>
              {STATUTS_LIVRABLE.map(s => <option key={s} value={s}>{STATUT_LIVRABLE_LABELS[s]}</option>)}
            </select>
          </div>

          <div>
            <label className={labelCls}>État de livrable</label>
            <select value={form.etat} onChange={e => handle('etat', e.target.value)} className={inputCls}>
              {ETATS_LIVRABLE.map(e => <option key={e} value={e}>{ETAT_LIVRABLE_LABELS[e]}</option>)}
            </select>
          </div>

          <div>
            <label className={labelCls}>Réponse en attente</label>
            <select value={form.reponse_attente} onChange={e => handle('reponse_attente', e.target.value)} className={inputCls}>
              {REPONSES_ATTENTE.map(r => <option key={r} value={r}>{REPONSE_ATTENTE_LABELS[r]}</option>)}
            </select>
          </div>

          <div>
            <label className={labelCls}>Chargé de projet</label>
            <select value={form.charge_projet} onChange={e => handle('charge_projet', e.target.value)} className={inputCls}>
              <option value="">—</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
            </select>
          </div>

          {/* Reçu de */}
          <div>
            <label className={labelCls}>Reçu de</label>
            <select value={form.recu_de_user_id} onChange={e => {
              const u = users.find(x => x.id === e.target.value);
              handle('recu_de_user_id', e.target.value);
              handle('recu_de_user_name', u?.full_name || u?.email || '');
            }} className={inputCls}>
              <option value="">—</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
            </select>
          </div>

          {/* Entrepreneur responsable */}
          <div>
            <label className={labelCls}>Entrepreneur responsable</label>
            <CreatableCombobox
              value={form.entrepreneur_responsable_nom}
              items={entrepreneurs}
              displayKey="nom"
              onSelect={handleEntrepreneurSelect}
              onCreate={handleEntrepreneurCreate}
              placeholder="Sélectionner ou créer…"
            />
          </div>

          {/* Créé par — auto + non modifiable */}
          <div>
            <label className={labelCls}>Créé par</label>
            <div className="relative">
              <input value={form.created_by_name || form.created_by || ''} readOnly
                className={`${inputCls} bg-muted cursor-not-allowed text-muted-foreground pr-8`} />
              <Lock className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>

          {/* Gestionnaire de livrable — auto depuis chargé de projet */}
          <div>
            <label className={labelCls}>Gestionnaire de livrable</label>
            <div className="relative">
              <input value={form.gestionnaire_livrable_name || 'Chargé de projet du projet'} readOnly
                className={`${inputCls} bg-muted cursor-not-allowed text-muted-foreground pr-8`} />
              <Lock className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>

          {/* Emplacement — lié à entité Lieu */}
          <div>
            <label className={labelCls}>Emplacement</label>
            <LieuDropdown
              value={form.lieu_nom || form.emplacement_id}
              onChange={(v) => handle('lieu_nom', v)}
              projet_id={form.projet_id || projetIdFixed}
              placeholder="Sélectionner ou ajouter un lieu…"
            />
          </div>

          <div>
            <label className={labelCls}>Contrat</label>
            <DbLocaleDropdown type="Contrat"
              value={form.contrat}
              onChange={v => handle('contrat', v)}
              projet_id={form.projet_id || projetIdFixed}
            />
          </div>

          <div>
            <label className={labelCls}>Date d'échéance</label>
            <input type="date" value={form.date_echeance} onChange={e => handle('date_echeance', e.target.value)} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Date de soumission</label>
            <input type="date" value={form.date_soumission} onChange={e => handle('date_soumission', e.target.value)} className={inputCls} />
          </div>

          {/* Privé */}
          <div className="md:col-span-3">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-foreground">
              <input type="checkbox" checked={form.prive} onChange={e => handle('prive', e.target.checked)} className="rounded accent-primary w-4 h-4" />
              Privé — visible uniquement par les membres du projet
            </label>
          </div>
        </div>
      </CollapsibleSection>
      
       {/* [2] FLUX DE TRAVAIL — déplacé en haut du formulaire */}
      
      {/* Champs spécifiques par type — AT / AB / AI / AL / AP / DMT / QRT */}
      {(hasMTQ || isDMT || isQRT) && (
        <CollapsibleSection title={`Champs spécifiques — ${form.type_livrable}`} defaultOpen={true} icon={Info} iconColor="text-amber-600">
          <div className="space-y-4 mt-2">

            {/* MTQ numéro commun AT/AB/AI/AL/AP */}
            {hasMTQ && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>MTQ Numéro</label>
                  <input value={form.numero_mtq} onChange={e => handle('numero_mtq', e.target.value)} placeholder="MTQ-000001" className={inputCls} />
                </div>
              </div>
            )}

            {/* AT — Avis de tensionnement */}
            {isAT && (<div className="space-y-3 border-t border-border pt-3">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Avis de tensionnement</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Résistance du coulis de calage</label>
                  <input value={form.resistance_coulis} onChange={e => handle('resistance_coulis', e.target.value)} className={inputCls} />
                </div>
                <div><label className={labelCls}>Tension recherchée</label>
                  <input value={form.tension_recherchee} onChange={e => handle('tension_recherchee', e.target.value)} className={inputCls} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Date prévu</label>
                  <input type="date" value={form.date_prevu_at} onChange={e => handle('date_prevu_at', e.target.value)} className={inputCls} />
                </div>
                <div><label className={labelCls}>Heure prévu</label>
                  <input type="time" value={form.heure_prevu_at} onChange={e => handle('heure_prevu_at', e.target.value)} className={inputCls} />
                </div>
              </div>
              <div><label className={labelCls}>Description des éléments à mettre en tension</label>
                <TiptapEditor value={form.tension_notice} onChange={v => handle('tension_notice', v)} rows={4} placeholder="Description…" />
              </div>
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Vérifications avant tensionnement</p>
              <div className="space-y-2">
                {[
                  {k:'verin',l:'1 Vérin'},
                  {k:'pompe',l:'2 Pompe'},
                  {k:'manometre',l:'3 Manomètre'},
                  {k:'cle_dynamometrique',l:'4 Clé dynamométrique'},
                ].map(v => {
                  const cur = (form.verifications_tensionnement||{})[v.k] || {};
                  const statuts = Array.isArray(cur.statuts) ? cur.statuts : [];
                  const toggleStatut = (opt) => {
                    const next = statuts.includes(opt) ? statuts.filter(s => s !== opt) : [...statuts, opt];
                    handle('verifications_tensionnement', {...(form.verifications_tensionnement||{}), [v.k]: {...cur, statuts: next}});
                  };
                  return (
                    <div key={v.k} className="border border-border rounded-lg p-2 space-y-2">
                      <label className="text-xs font-medium text-foreground">{v.l}</label>
                      <div className="flex gap-3 flex-wrap">
                        {['C','NC','N/A','Modèle','Capacité'].map(opt => (
                          <label key={opt} className="flex items-center gap-1 text-xs cursor-pointer">
                            <input type="checkbox" checked={statuts.includes(opt)} onChange={() => toggleStatut(opt)} className="w-3 h-3" />
                            {opt}
                          </label>
                        ))}
                      </div>
                      <div><label className="text-[10px] text-muted-foreground">Date prévue</label>
                        <input type="date" value={cur.date||''} onChange={e => handle('verifications_tensionnement', {...(form.verifications_tensionnement||{}), [v.k]: {...cur, date: e.target.value}})} className={inputCls + ' text-xs py-1'} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div><label className={labelCls}>Constats et commentaires du représentant du surveillant à l'inspection</label>
                <TiptapEditor value={form.constats_representant_at} onChange={v => handle('constats_representant_at', v)} rows={3} placeholder="Constats…" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.recu_superviseur_interlag} onChange={v => handle('recu_superviseur_interlag', v)} label="Reçu par le superviseur Interlag" />
                </div>
                <div><label className={labelCls}>Date reçu superviseur</label>
                  <input type="date" value={form.date_recu_superviseur} onChange={e => handle('date_recu_superviseur', e.target.value)} className={inputCls} />
                </div>
              </div>
              <div><label className={labelCls}>Autorisation de tensionner</label>
                <TiptapEditor value={form.autorisation_tensionner} onChange={v => handle('autorisation_tensionner', v)} rows={3} placeholder="Autorisation…" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.representant_surveillant} onChange={v => handle('representant_surveillant', v)} label="Représentant du surveillant" />
                </div>
                <div><label className={labelCls}>Date représentant</label>
                  <input type="date" value={form.date_representant_surveillant} onChange={e => handle('date_representant_surveillant', e.target.value)} className={inputCls} />
                </div>
              </div>
            </div>)}

            {/* AB — Avis de bétonnage */}
            {isAB && (<div className="space-y-3 border-t border-border pt-3">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Avis de bétonnage</p>
              <div><label className={labelCls}>Description des éléments à bétonner</label>
                <TiptapEditor value={form.concreting_notice} onChange={v => handle('concreting_notice', v)} rows={4} placeholder="Description…" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Volume approximatif</label><input value={form.volume_approximatif} onChange={e => handle('volume_approximatif', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Bris du cylindre témoin</label><input value={form.bris_cylindre} onChange={e => handle('bris_cylindre', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Formule de mélange</label><input value={form.formule_melange} onChange={e => handle('formule_melange', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date prévue</label><input type="date" value={form.date_prevue} onChange={e => handle('date_prevue', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Heure prévue</label><input type="time" value={form.heure_prevue} onChange={e => handle('heure_prevue', e.target.value)} className={inputCls} /></div>
              </div>
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Vérifications avant coulée</p>
              <div className="space-y-2">
                {[
                  {k:'prep',l:'1 Préparation de surface'},{k:'lignes',l:'2 Lignes et niveaux'},
                  {k:'coffrages',l:'3 Coffrages'},{k:'armature',l:'4 Armature'},
                  {k:'pieces_encastres',l:'5 Pièce à encastrés'},{k:'ancrages_boulons',l:'6 Ancrages (boulons / goujons)'},
                  {k:'technique_murissement',l:'7 Technique de mûrissement'},{k:'protection_gel',l:'8 Protection contre gel'},
                ].map(v => {
                  const cur = (form.verifications_avant_coulee||{})[v.k] || {};
                  const toggle = (opt) => {
                    const statuts = Array.isArray(cur.statuts) ? [...cur.statuts] : [];
                    const idx = statuts.indexOf(opt);
                    if (idx >= 0) statuts.splice(idx, 1); else statuts.push(opt);
                    handle('verifications_avant_coulee', {...(form.verifications_avant_coulee||{}), [v.k]: {...cur, statuts}});
                  };
                  return (
                    <div key={v.k} className="border border-border rounded-lg p-2 space-y-1">
                      <label className="text-xs font-medium text-foreground">{v.l}</label>
                      <div className="flex gap-3 flex-wrap">
                        {['C','N/A','NC','RESP'].map(opt => {
                          const disabled = opt === 'NC' || opt === 'RESP';
                          return (
                            <label key={opt} className={`flex items-center gap-1 text-xs ${disabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}>
                              <input type="checkbox" checked={(Array.isArray(cur.statuts) ? cur.statuts : []).includes(opt)}
                                onChange={() => !disabled && toggle(opt)} disabled={disabled} className="w-3 h-3" />
                              {opt}
                            </label>
                          );
                        })}
                      </div>
                      <div><label className="text-[10px] text-muted-foreground">Date prévue</label>
                        <input type="date" value={cur.date||''} onChange={e => handle('verifications_avant_coulee',{...(form.verifications_avant_coulee||{}), [v.k]: {...cur, date: e.target.value}})} className={inputCls + ' text-xs py-1'} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div><label className={labelCls}>Constats et commentaires du surveillant à l'inspection</label>
                <TiptapEditor value={form.constats_representant_ab} onChange={v => handle('constats_representant_ab', v)} rows={3} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.recu_superviseur_interlag} onChange={v => handle('recu_superviseur_interlag', v)} label="Reçu par le superviseur Interlag" />
                </div>
                <div><label className={labelCls}>Date reçu superviseur</label><input type="date" value={form.date_recu_superviseur} onChange={e => handle('date_recu_superviseur', e.target.value)} className={inputCls} /></div>
              </div>
              <div><label className={labelCls}>Autorisation de bétonnage</label>
                <TiptapEditor value={form.autorisation_betonnage} onChange={v => handle('autorisation_betonnage', v)} rows={3} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.representant_surveillant} onChange={v => handle('representant_surveillant', v)} label="Représentant du surveillant" />
                </div>
                <div><label className={labelCls}>Date représentant</label><input type="date" value={form.date_representant_surveillant} onChange={e => handle('date_representant_surveillant', e.target.value)} className={inputCls} /></div>
              </div>
            </div>)}

            {/* AI — Avis injection */}
            {isAI && (<div className="space-y-3 border-t border-border pt-3">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Avis d'injection</p>
              <div><label className={labelCls}>Description des éléments à injecter</label>
                <TiptapEditor value={form.injection_notice} onChange={v => handle('injection_notice', v)} rows={4} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Quantité approximative</label><input value={form.quantite_approximative} onChange={e => handle('quantite_approximative', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Formule de mélange</label><input value={form.formule_melange} onChange={e => handle('formule_melange', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date prévue</label><input type="date" value={form.date_prevue} onChange={e => handle('date_prevue', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Heure prévue</label><input type="time" value={form.heure_prevue} onChange={e => handle('heure_prevue', e.target.value)} className={inputCls} /></div>
              </div>
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Vérifications avant injection</p>
              <div className="space-y-2">
                {VERIFICATION_SOUS_SECTIONS_AI.map(v => {
                  const cur = (form.verifications_avant_injection||{})[v.key] || {};
                  const statuts = Array.isArray(cur.statuts) ? cur.statuts : (cur.statut ? [cur.statut] : []);
                  const toggleStatut = (opt) => {
                    const next = statuts.includes(opt) ? statuts.filter(s => s !== opt) : [...statuts, opt];
                    handle('verifications_avant_injection', {...(form.verifications_avant_injection||{}), [v.key]: {...cur, statuts: next}});
                  };
                  return (
                    <div key={v.key} className="border border-border rounded-lg p-2 space-y-1">
                      <label className="text-xs font-medium text-foreground">{v.label}</label>
                      <div className="flex gap-3 flex-wrap">
                        {['C','N/A','NC','RESP'].map(opt => (
                          <label key={opt} className="flex items-center gap-1 text-xs cursor-pointer">
                            <input type="checkbox" checked={statuts.includes(opt)} onChange={() => toggleStatut(opt)} className="w-3 h-3" />
                            {opt}
                          </label>
                        ))}
                      </div>
                      <div><label className="text-[10px] text-muted-foreground">Date prévue</label>
                        <input type="date" value={cur.date||''} onChange={e => handle('verifications_avant_injection',{...(form.verifications_avant_injection||{}), [v.key]: {...cur, date: e.target.value}})} className={inputCls + ' text-xs py-1'} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div><label className={labelCls}>Constats et commentaires du représentant du surveillant à l'inspection</label>
                <TiptapEditor value={form.constats_representant_ai} onChange={v => handle('constats_representant_ai', v)} rows={3} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.recu_superviseur_interlag} onChange={v => handle('recu_superviseur_interlag', v)} label="Reçu par le superviseur Interlag" />
                </div>
                <div><label className={labelCls}>Date reçu superviseur</label><input type="date" value={form.date_recu_superviseur} onChange={e => handle('date_recu_superviseur', e.target.value)} className={inputCls} /></div>
              </div>
              <div><label className={labelCls}>Autorisation d'injection</label>
                <TiptapEditor value={form.autorisation_injection} onChange={v => handle('autorisation_injection', v)} rows={3} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.representant_surveillant} onChange={v => handle('representant_surveillant', v)} label="Représentant du surveillant" />
                </div>
                <div><label className={labelCls}>Date représentant</label><input type="date" value={form.date_representant_surveillant} onChange={e => handle('date_representant_surveillant', e.target.value)} className={inputCls} /></div>
              </div>
            </div>)}

            {/* AL — Avis laboratoire */}
            {isAL && (<div className="space-y-3 border-t border-border pt-3">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Avis au laboratoire</p>
              <div><label className={labelCls}>Description</label>
                <TiptapEditor value={form.laboratory_notice} onChange={v => handle('laboratory_notice', v)} rows={4} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Quantité approximative</label><input value={form.quantite_approximative} onChange={e => handle('quantite_approximative', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Formule de mélange</label><input value={form.formule_melange} onChange={e => handle('formule_melange', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date prévue</label><input type="date" value={form.date_prevue} onChange={e => handle('date_prevue', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Heure prévue</label><input type="time" value={form.heure_prevue} onChange={e => handle('heure_prevue', e.target.value)} className={inputCls} /></div>
              </div>
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Vérifications avant laboratoire</p>
              <div className="space-y-2">
                {VERIFICATION_SOUS_SECTIONS_AL.map(v => {
                  const cur = (form.verifications_avant_travaux||{})[v.key] || {};
                  const statuts = Array.isArray(cur.statuts) ? cur.statuts : (cur.statut ? [cur.statut] : []);
                  const toggleStatut = (opt) => {
                    const next = statuts.includes(opt) ? statuts.filter(s => s !== opt) : [...statuts, opt];
                    handle('verifications_avant_travaux', {...(form.verifications_avant_travaux||{}), [v.key]: {...cur, statuts: next}});
                  };
                  return (
                    <div key={v.key} className="border border-border rounded-lg p-2 space-y-1">
                      <label className="text-xs font-medium text-foreground">{v.label}</label>
                      <div className="flex gap-3 flex-wrap">
                        {['C','N/A','RESP'].map(opt => (
                          <label key={opt} className="flex items-center gap-1 text-xs cursor-pointer">
                            <input type="checkbox" checked={statuts.includes(opt)} onChange={() => toggleStatut(opt)} className="w-3 h-3" />
                            {opt}
                          </label>
                        ))}
                      </div>
                      <div><label className="text-[10px] text-muted-foreground">Date prévue</label>
                        <input type="date" value={cur.date||''} onChange={e => handle('verifications_avant_travaux',{...(form.verifications_avant_travaux||{}), [v.key]: {...cur, date: e.target.value}})} className={inputCls + ' text-xs py-1'} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div><label className={labelCls}>Constats et commentaires du représentant du surveillant à l'inspection</label>
                <TiptapEditor value={form.constats_representant_al} onChange={v => handle('constats_representant_al', v)} rows={3} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.recu_superviseur_interlag} onChange={v => handle('recu_superviseur_interlag', v)} label="Reçu par le superviseur Interlag" />
                </div>
                <div><label className={labelCls}>Date reçu superviseur</label><input type="date" value={form.date_recu_superviseur} onChange={e => handle('date_recu_superviseur', e.target.value)} className={inputCls} /></div>
              </div>
              <div><label className={labelCls}>Autorisation de procéder</label>
                <TiptapEditor value={form.autorisation_proceder} onChange={v => handle('autorisation_proceder', v)} rows={3} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.representant_surveillant} onChange={v => handle('representant_surveillant', v)} label="Représentant du surveillant" />
                </div>
                <div><label className={labelCls}>Date représentant</label>
                  <input type="date" value={form.date_representant_surveillant} onChange={e => handle('date_representant_surveillant', e.target.value)} className={inputCls} />
                </div>
              </div>
            </div>)}

            {/* AP — Avis pavage */}
            {isAP && (<div className="space-y-3 border-t border-border pt-3">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Avis de pavage</p>
              <div><label className={labelCls}>Description des éléments à paver</label>
                <TiptapEditor value={form.paving_notice} onChange={v => handle('paving_notice', v)} rows={4} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Quantité approximative</label><input value={form.quantite_approximative} onChange={e => handle('quantite_approximative', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Formule d'enrobé</label><input value={form.formule_enrobe} onChange={e => handle('formule_enrobe', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Épaisseur</label><input value={form.epaisseur} onChange={e => handle('epaisseur', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Superficie</label><input value={form.superficie} onChange={e => handle('superficie', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date prévue</label><input type="date" value={form.date_prevue} onChange={e => handle('date_prevue', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Heure prévue</label><input type="time" value={form.heure_prevue} onChange={e => handle('heure_prevue', e.target.value)} className={inputCls} /></div>
              </div>
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Vérifications avant pavage</p>
              <div className="space-y-2">
                {VERIFICATION_SOUS_SECTIONS_AP.map(v => {
                  const cur = (form.verifications_avant_travaux||{})[v.key] || {};
                  const statuts = Array.isArray(cur.statuts) ? cur.statuts : (cur.statut ? [cur.statut] : []);
                  const toggleStatut = (opt) => {
                    const next = statuts.includes(opt) ? statuts.filter(s => s !== opt) : [...statuts, opt];
                    handle('verifications_avant_travaux', {...(form.verifications_avant_travaux||{}), [v.key]: {...cur, statuts: next}});
                  };
                  return (
                    <div key={v.key} className="border border-border rounded-lg p-2 space-y-1">
                      <label className="text-xs font-medium text-foreground">{v.label}</label>
                      <div className="flex gap-3 flex-wrap">
                        {['C','N/A','NC','RESP'].map(opt => {
                          const disabled = opt === 'NC';
                          return (
                            <label key={opt} className={`flex items-center gap-1 text-xs ${disabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}>
                              <input type="checkbox" checked={statuts.includes(opt)} onChange={() => !disabled && toggleStatut(opt)} disabled={disabled} className="w-3 h-3" />
                              {opt}
                            </label>
                          );
                        })}
                      </div>
                      <div><label className="text-[10px] text-muted-foreground">Date prévue</label>
                        <input type="date" value={cur.date||''} onChange={e => handle('verifications_avant_travaux',{...(form.verifications_avant_travaux||{}), [v.key]: {...cur, date: e.target.value}})} className={inputCls + ' text-xs py-1'} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div><label className={labelCls}>Constats et commentaires du représentant du surveillant à l'inspection</label>
                <TiptapEditor value={form.constats_representant_ap} onChange={v => handle('constats_representant_ap', v)} rows={3} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.recu_superviseur_interlag} onChange={v => handle('recu_superviseur_interlag', v)} label="Reçu par le superviseur Interlag" />
                </div>
                <div><label className={labelCls}>Date reçu superviseur</label><input type="date" value={form.date_recu_superviseur} onChange={e => handle('date_recu_superviseur', e.target.value)} className={inputCls} /></div>
              </div>
              <div><label className={labelCls}>Autorisation de paver</label>
                <TiptapEditor value={form.autorisation_paver} onChange={v => handle('autorisation_paver', v)} rows={3} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <UserSelector value={form.representant_surveillant} onChange={v => handle('representant_surveillant', v)} label="Représentant du surveillant" />
                </div>
                <div><label className={labelCls}>Date représentant</label><input type="date" value={form.date_representant_surveillant} onChange={e => handle('date_representant_surveillant', e.target.value)} className={inputCls} /></div>
              </div>
            </div>)}

            {/* DMT — Demande de modification technique */}
            {isDMT && (<div className="space-y-3 border-t border-border pt-3">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Demande de modification technique</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Numéro DMT</label><input value={form.numero_dmt} onChange={e => handle('numero_dmt', e.target.value)} placeholder="DMT-000001" className={inputCls} /></div>
                <div><label className={labelCls}>Numéro de dossier</label><input value={form.numero_dossier} onChange={e => handle('numero_dossier', e.target.value)} placeholder="D-000-000-001" className={inputCls} /></div>
                <div className="md:col-span-2">
                  <UserSelector value={form.demandeur_dmt} onChange={v => handle('demandeur_dmt', v)} label="Demandeur" />
                </div>
                <div><label className={labelCls}>Nom du demandeur</label><input value={form.nom_demandeur_dmt} onChange={e => handle('nom_demandeur_dmt', e.target.value)} placeholder="Nom libre si non en base…" className={inputCls} /></div>
                <div><label className={labelCls}>Nom du surveillant</label><input value={form.nom_surveillant} onChange={e => handle('nom_surveillant', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date de la DMT</label><input type="date" value={form.date_dmt} onChange={e => handle('date_dmt', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Objet de la DMT</label><input value={form.objet_dmt} onChange={e => handle('objet_dmt', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date de réponse requise</label><input type="date" value={form.date_reponse_requise} onChange={e => handle('date_reponse_requise', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date de transmission</label><input type="date" value={form.date_transmission} onChange={e => handle('date_transmission', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Heure de transmission</label><input type="time" value={form.heure_transmission} onChange={e => handle('heure_transmission', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date de retour à l'entrepreneur</label><input type="date" value={form.date_retour_entrepreneur} onChange={e => handle('date_retour_entrepreneur', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Heure de retour</label><input type="time" value={form.heure_retour} onChange={e => handle('heure_retour', e.target.value)} className={inputCls} /></div>
              </div>
              <div><label className={labelCls}>Description et justification de la demande</label>
                <TiptapEditor value={form.description_justification} onChange={v => handle('description_justification', v)} rows={4} />
              </div>
              <div><label className={labelCls}>Modification proposée</label>
                <TiptapEditor value={form.modification_proposee} onChange={v => handle('modification_proposee', v)} rows={4} />
              </div>
              {/* Incidences — checkboxes */}
              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input type="checkbox" checked={!!form.incidence_echeancier} onChange={e => handle('incidence_echeancier', e.target.checked)} className="rounded w-4 h-4 accent-primary" />
                  Incidence sur l'échéancier
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input type="checkbox" checked={!!form.incidence_couts} onChange={e => handle('incidence_couts', e.target.checked)} className="rounded w-4 h-4 accent-primary" />
                  Incidence sur les coûts
                </label>
              </div>
              {/* Analyse DMT — badges multi-sélection */}
              <div>
                <label className={labelCls}>Analyse de la DMT</label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {[
                    { val: 'acceptee', label: 'Acceptée', cls: 'border-green-300 text-green-700 bg-green-50' },
                    { val: 'refusee', label: 'Refusée', cls: 'border-red-300 text-red-700 bg-red-50' },
                    { val: 'acceptee_annotee', label: 'Acceptée telle qu\'annotée', cls: 'border-blue-300 text-blue-700 bg-blue-50' },
                    { val: 'resoumettre', label: 'Soumettre à nouveau', cls: 'border-amber-300 text-amber-700 bg-amber-50' },
                  ].map(opt => {
                    const selected = (Array.isArray(form.analyse_dmt) ? form.analyse_dmt : []).includes(opt.val);
                    const toggle = () => {
                      const cur = Array.isArray(form.analyse_dmt) ? form.analyse_dmt : [];
                      handle('analyse_dmt', selected ? cur.filter(v => v !== opt.val) : [...cur, opt.val]);
                    };
                    return (
                      <button key={opt.val} type="button" onClick={toggle}
                        className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-all ${selected ? opt.cls + ' ring-2 ring-offset-1 ring-current' : 'border-border text-muted-foreground hover:bg-muted'}`}>
                        {selected ? '☑' : '☐'} {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div><label className={labelCls}>Recommandations</label>
                <TiptapEditor value={form.recommandations} onChange={v => handle('recommandations', v)} rows={3} />
              </div>
            </div>)}

            {/* QRT — Question technique */}
            {isQRT && (<div className="space-y-3 border-t border-border pt-3">
              <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Question technique</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className={labelCls}>Numéro QRT</label><input value={form.numero_qrt} onChange={e => handle('numero_qrt', e.target.value)} placeholder="QRT-000001" className={inputCls} /></div>
                <div><label className={labelCls}>Numéro de dossier</label><input value={form.numero_dossier} onChange={e => handle('numero_dossier', e.target.value)} placeholder="D-000-000-001" className={inputCls} /></div>
                <div className="md:col-span-2">
                  <UserSelector value={form.demandeur_qrt} onChange={v => handle('demandeur_qrt', v)} label="Demandeur" />
                </div>
                <div><label className={labelCls}>Nom du surveillant</label><input value={form.nom_surveillant_qrt} onChange={e => handle('nom_surveillant_qrt', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Objet de la QRT</label><input value={form.objet_qrt} onChange={e => handle('objet_qrt', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date de la QRT</label><input type="date" value={form.date_qrt} onChange={e => handle('date_qrt', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date de réponse requise</label><input type="date" value={form.date_reponse_requise_qrt} onChange={e => handle('date_reponse_requise_qrt', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Date de retour</label><input type="date" value={form.date_retour_qrt} onChange={e => handle('date_retour_qrt', e.target.value)} className={inputCls} /></div>
                <div><label className={labelCls}>Heure de retour</label><input type="time" value={form.heure_retour_qrt} onChange={e => handle('heure_retour_qrt', e.target.value)} className={inputCls} /></div>
              </div>
              <div><label className={labelCls}>Description de la question technique</label>
                <TiptapEditor value={form.description_question} onChange={v => handle('description_question', v)} rows={4} />
              </div>
              {/* Incidences QRT — checkboxes */}
              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input type="checkbox" checked={!!form.incidence_echeancier_qrt} onChange={e => handle('incidence_echeancier_qrt', e.target.checked)} className="rounded w-4 h-4 accent-primary" />
                  Incidence sur l'échéancier
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input type="checkbox" checked={!!form.incidence_couts_qrt} onChange={e => handle('incidence_couts_qrt', e.target.checked)} className="rounded w-4 h-4 accent-primary" />
                  Incidence sur les coûts
                </label>
              </div>
              <div><label className={labelCls}>Recommandations</label>
                <TiptapEditor value={form.recommandations_qrt} onChange={v => handle('recommandations_qrt', v)} rows={3} />
              </div>
            </div>)}

          </div>
        </CollapsibleSection>
      )}

      {/* [3] DÉTAIL */}
      <CollapsibleSection title="Détail" defaultOpen={false} icon={Info} iconColor="text-teal-600">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
          <div>
            <label className={labelCls}>Soumettre avant</label>
            <input type="date" value={form.date_soumettre_avant} onChange={e => handle('date_soumettre_avant', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Date de réception</label>
            <input type="date" value={form.date_reception} onChange={e => handle('date_reception', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Heure de soumission</label>
            <input type="time" value={form.heure_soumission} onChange={e => handle('heure_soumission', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Heure d'envoi du livrable</label>
            <input type="time" value={form.heure_envoi} onChange={e => handle('heure_envoi', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Heure de réception de la réponse</label>
            <input type="time" value={form.heure_reception_reponse} onChange={e => handle('heure_reception_reponse', e.target.value)} className={inputCls} />
          </div>
        </div>
      </CollapsibleSection>

      {/* [4] DESCRIPTION — RichText + pièces jointes */}
      <CollapsibleSection title="Description" defaultOpen={false} icon={AlignLeft} iconColor="text-purple-600">
        <div className="space-y-3 mt-2">
          {form.descriptions.map((bloc, i) => (
            <div key={bloc.id || i} className="bg-muted/30 rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-2">
                <input value={bloc.titre || ''} onChange={e => updateDesc(i, 'titre', e.target.value)} placeholder="Titre de la section (optionnel)" className={`${inputCls} flex-1`} />
                <button type="button" onClick={() => removeDesc(i)} className="p-1.5 rounded hover:bg-destructive/10 text-destructive flex-shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <TiptapEditor value={bloc.contenu_html || ''} onChange={v => updateDesc(i, 'contenu_html', v)} rows={5} placeholder="Contenu de la section…" />
            </div>
          ))}
          <button type="button" onClick={addDesc}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 transition-colors">
            <Plus className="w-3 h-3" /> Ajouter une section
          </button>
          {/* Pièces jointes description */}
          <div className="mt-2">
            <label className={labelCls}>Pièces jointes (description)</label>
            <PiecesJointesModule
              value={form.description_attachments}
              onChange={v => handle('description_attachments', v)}
            />
          </div>
        </div>
      </CollapsibleSection>

      {/* Dessins liés */}
      <CollapsibleSection title="Dessins liés / intégrés" defaultOpen={false} icon={Link} iconColor="text-gray-600">
        <div className="space-y-2 mt-2">
          {form.dessins_lies.map((d, i) => (
            <div key={i} className="flex gap-2 items-center">
              <input value={d.label || ''} onChange={e => updateDessin(i, 'label', e.target.value)} placeholder="Label / référence" className={`${inputCls} flex-1`} />
              <input value={d.url || ''} onChange={e => updateDessin(i, 'url', e.target.value)} placeholder="URL du dessin" className={`${inputCls} flex-1`} />
              <button type="button" onClick={() => removeDessin(i)} className="p-1.5 rounded hover:bg-destructive/10 text-destructive flex-shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button type="button" onClick={addDessin}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 transition-colors">
            <Link className="w-3 h-3" /> Ajouter un lien
          </button>
        </div>
      </CollapsibleSection>

      {/* VÉRIFICATION INJECTION BÉTON — RETIRÉ DU FORMULAIRE LIVRABLE */}
      {/* Conservé pour intégration future */}
      {/* <CollapsibleSection title="Vérification avant injection béton"> */}
      {/*   <VerificationInjection value={form.verification_injection} onChange={v => handle('verification_injection', v)} /> */}
      {/* </CollapsibleSection> */}

      {/* [5] RÉFÉRENCES — remplace Notes internes */}
      <CollapsibleSection title="Références" defaultOpen={false} icon={BookOpen} iconColor="text-orange-600">
        <div className="space-y-3 mt-2">
          <TiptapEditor
            value={form.references_texte}
            onChange={v => handle('references_texte', v)}
            rows={6}
            placeholder="Références, liens, instructions spéciales…"
          />
          <div>
            <label className={labelCls}>Pièces jointes (références)</label>
            <PiecesJointesModule
              value={form.references_attachments}
              onChange={v => handle('references_attachments', v)}
            />
          </div>
        </div>
      </CollapsibleSection>

      {/* Distribution */}
      <CollapsibleSection title="Distribution" defaultOpen={false} icon={Users} iconColor="text-teal-600">
        <div className="mt-2">
          <DistributionSelector selected={form.distribution} onChange={v => handle('distribution', v)} users={users} />
          <p className="text-xs text-muted-foreground mt-2">Ces utilisateurs seront les destinataires par défaut de l'email d'envoi.</p>
        </div>
      </CollapsibleSection>

      {/* [6] SIGNATURES ÉLECTRONIQUES */}
      <CollapsibleSection title="Signatures électroniques" defaultOpen={false} icon={PenTool} iconColor="text-purple-600">
        <div className="mt-2">
          <p className="text-xs text-muted-foreground mb-3">
            Rôles suggérés : <strong>Client</strong>, <strong>Responsable</strong>. Saisissez le nom puis signez.
          </p>
          <SignatureBlock
            signatures={form.signatures_securisees}
            onChange={v => handle('signatures_securisees', v)}
            isLocked={false}
            formData={form}
            currentUser={currentUser}
          />
        </div>
      </CollapsibleSection>

      {/* [7] STATUT DU FORMULAIRE */}
      <CollapsibleSection title="Statut du formulaire" defaultOpen={false} icon={FileText} iconColor="text-gray-600">
        <div className="mt-2">
          <StatutFormulaireModule value={form.statut_formulaire} onChange={v => handle('statut_formulaire', v)} />
        </div>
      </CollapsibleSection>

      {/* Actions */}
        {/* Lier un document — optionnel, filtré par même projet */}
        <LinkedDocumentPicker
          projetId={form.projet_id || projetIdFixed || ''}
          linkedBtId={linkedBtId}
          setLinkedBtId={setLinkedBtId}
          linkedOdcpId={linkedOdcpId}
          setLinkedOdcpId={setLinkedOdcpId}
          allBTs={allBTs || []}
          allODCPs={allODCPs || []}
          hideLivrable
        />
      <div className="flex gap-2 justify-end pt-2 border-t border-border">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">{t('common.cancel')}</button>
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium disabled:opacity-60">
          {saving ? 'Enregistrement…' : t('common.save')}
        </button>
      </div>
    </form>
  );
}