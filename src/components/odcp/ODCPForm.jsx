import React, { useState, useEffect, useRef } from 'react';

import { base44 } from '@/api/base44Client';
import { serialFetch } from '../../lib/apiQueue';
import { useApp } from '@/lib/AppContext';
import { notify } from '../../lib/useNotifications';
import LinkedDocumentPicker from '../shared/LinkedDocumentPicker';
import CollapsibleSection from '../shared/CollapsibleSection';
import TiptapEditor from '../shared/TiptapEditor';
import PiecesJointesModule from '../shared/PiecesJointesModule';
import StatutFormulaireModule from '../shared/StatutFormulaireModule';
import SignatureBlock from '../signature/SignatureBlock';
import ODCPFluxTravail from './ODCPFluxTravail';
import ODCPBTLinker from './ODCPBTLinker';
import ProjectSelect from '../common/ProjectSelect';
import UserSelect from '../shared/UserSelect';
import LieuDropdown from '../common/LieuDropdown';
import DbLocaleDropdown from '../shared/DbLocaleDropdown';
import {
  FileSignature, DollarSign, GitBranch, PenTool, Paperclip, FileText, Calendar, Plus, Trash2
} from 'lucide-react';
// v2026-05-06 — Mathis: Numéro de révision, retrait Statut réponse, Responsable DB
import RevisionField from '../shared/RevisionField';
import { sanitizeForm } from '../../lib/sanitizeForm';

// Strips HTML tags to get plain text (fix for fields that may have stored HTML)
const stripHtml = (v) => v ? v.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() : '';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";



export const STATUTS_ODCP = [
  { value: 'ebauche',                label: 'Ébauche' },
  { value: 'en_att_tarifs',          label: 'En attente de tarifs' },
  { value: 'en_att_ne_pas_proceder', label: 'En attente — Ne pas procéder' },
  { value: 'en_att_revise',          label: 'En attente — Révisé' },
  { value: 'approuve',               label: 'Approuvé' },
];

function YesNoToggle({ value, onChange, disabled = false }) {
  return (
    <div className="flex gap-2 mt-1">
      <button type="button" disabled={disabled}
        onClick={() => onChange(true)}
        className={`px-5 py-2 text-sm rounded-lg border font-medium transition-colors ${value === true ? 'bg-green-500 text-white border-green-500' : 'border-border text-muted-foreground hover:bg-muted'}`}>
        OUI
      </button>
      <button type="button" disabled={disabled}
        onClick={() => onChange(false)}
        className={`px-5 py-2 text-sm rounded-lg border font-medium transition-colors ${value === false ? 'bg-red-400 text-white border-red-400' : 'border-border text-muted-foreground hover:bg-muted'}`}>
        NON
      </button>
    </div>
  );
}

export default function ODCPForm({ odcp, projetIdFixed, dbLocale, allBTs = [], allLivrables = [], onSave, onCancel, t }) {
  const { currentUser } = useApp();
  const [saving, setSaving] = useState(false);
  const [revError, setRevError] = useState('');
  const [signaturesSecurisees, setSignaturesSecurisees] = useState(odcp?.signatures_securisees || []);
  // Si on ouvre un ODCP existant et que la liste n'a pas retourné les signatures (champ lourd),
  // charger l'objet complet depuis la DB pour récupérer les signatures
  // Charger TOUJOURS les données complètes depuis DB quand on ouvre un ODCP existant
  // La liste (filter) ne retourne pas les champs JSON lourds (signatures, images base64)
  // Ref pour ne charger la DB qu'une seule fois au mount (évite d'écraser les saisies)
  const dbLoadedRef = useRef(false);
  useEffect(() => {
    if (!odcp?.id || dbLoadedRef.current) return;
    dbLoadedRef.current = true;
    base44.entities.ODCP.get(odcp.id).then(full => {
      if (!full) return;
      setSignaturesSecurisees(full.signatures_securisees || []);
        // Initialisation depuis DB — utiliser ?? pour les strings afin de conserver '' (chaîne vide) de la DB
        setForm(f => ({
          ...f,
          responsable_nom:            full.responsable_nom            ?? f.responsable_nom,
          responsable:                full.responsable_nom            ?? full.responsable ?? f.responsable,
          ordre_changement_contrat_principal: full.ordre_changement_contrat_principal ?? f.ordre_changement_contrat_principal,
          contrat:                    full.contrat                    ?? f.contrat,
          methode_comptable:          full.methode_comptable          ?? f.methode_comptable,
          a_destinataire:             full.a_destinataire             ?? f.a_destinataire,
          de_expediteur:              full.de_expediteur              ?? f.de_expediteur,
          lieu:                       full.lieu                       ?? f.lieu,
          titre:                      full.titre                      ?? f.titre,
          titre_odcp:                 full.titre_odcp                 ?? f.titre_odcp,
          statut:                     full.statut                     ?? f.statut,
          description:                full.description                ?? f.description,
          reference_texte:            full.reference_texte            ?? f.reference_texte,
          commentaire:                full.commentaire                ?? f.commentaire,
          lignes_sommaire:            full.lignes_sommaire            ?? f.lignes_sommaire,
          bt_lies:                    full.bt_lies                    ?? f.bt_lies,
          pieces_jointes:             full.pieces_jointes             ?? f.pieces_jointes,
          flux_travail:               full.flux_travail               ?? f.flux_travail,
          date_echeance:              full.date_echeance              ?? f.date_echeance,
          date_envoi:                 full.date_envoi                 ?? f.date_envoi,
          date_soumission:            full.date_soumission            ?? f.date_soumission,
          date_reception_ordre_signe: full.date_reception_ordre_signe ?? f.date_reception_ordre_signe,
          date_creation:              full.date_creation              ?? f.date_creation,
          execute:                    full.execute                    ?? f.execute,
          changement_sur_chantier:    full.changement_sur_chantier    ?? f.changement_sur_chantier,
          paye_en_totalite:           full.paye_en_totalite           ?? f.paye_en_totalite,
          montant_base:               full.montant_base               ?? f.montant_base,
          montant_total:              full.montant_total              ?? f.montant_total,
        }));
    }).catch(() => {});
  }, [odcp?.id]);
  const isLocked = odcp?.is_locked === true;
  const [statutsReponse, setStatutsReponse] = useState([]);
  const [form, setForm] = useState({
    projet_id:                  odcp?.projet_id              ?? projetIdFixed ?? '',
    revision:                   odcp?.revision || odcp?.numero || '',
    titre:                      odcp?.titre                  ?? '',
    titre_odcp:                 odcp?.titre_odcp             ?? '',
    statut:                     odcp?.statut                 ?? 'ebauche',
    lieu:                       odcp?.lieu                   ?? '',
    contrat:                    odcp?.contrat                ?? '',
    a_destinataire:             odcp?.a_destinataire         ?? '',
    de_expediteur:              odcp?.de_expediteur          ?? '',
    responsable_id:             odcp?.responsable_id ?? '',
    responsable_nom:            odcp?.responsable_nom ?? odcp?.responsable ?? '',
    statut_reponse_id:          odcp?.statut_reponse_id ?? '',
    statut_reponse_label:       odcp?.statut_reponse_label ?? '',    
    ordre_changement_contrat_principal: odcp?.ordre_changement_contrat_principal ?? '',
    date_echeance:              odcp?.date_echeance          ?? '',
    date_envoi:                 odcp?.date_envoi             ?? '',
    changement_sur_chantier:    odcp?.changement_sur_chantier ?? false,
    methode_comptable:          odcp?.methode_comptable      ?? '',
    impact_echeancier:          odcp?.impact_echeancier      ?? '',
    date_soumission:            odcp?.date_soumission        ?? '',
    date_reception_ordre_signe: odcp?.date_reception_ordre_signe ?? '',
    date_creation:              odcp?.date_creation           ?? (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); })(),
    execute:                    odcp?.execute                ?? false,
    paye_en_totalite:           odcp?.paye_en_totalite       ?? false,
    description:                odcp?.description            ?? '',
    reference_texte:            odcp?.reference_texte        ?? '',
    commentaire:                odcp?.commentaire            ?? '',
    montant_base:               odcp?.montant_base           ?? 0,
    montant_total:              odcp?.montant_total          ?? 0,
    bt_lies:                    odcp?.bt_lies                ?? [],
    lignes_sommaire:            odcp?.lignes_sommaire        ?? [],
    supplements:                odcp?.supplements            ?? [],
    flux_travail:               odcp?.flux_travail           ?? {},
    pieces_jointes:             odcp?.pieces_jointes         ?? [],
    statut_formulaire:          odcp?.statut_formulaire      ?? 'brouillon',
    cree_par:                   odcp?.cree_par               ?? '',
    cree_par_name:              odcp?.cree_par_name          ?? '',
    is_locked:                  odcp?.is_locked              ?? false,
  });
  const [linkedBtId, setLinkedBtId]             = useState(odcp?.linked_bt_id || '');
  const [linkedLivrableId, setLinkedLivrableId] = useState(odcp?.linked_livrable_id || '');
  
  // Remplir créé par avec l'utilisateur connecté
  useEffect(() => {
    if (currentUser && !form.cree_par) {
      setForm(f => ({
        ...f,
        cree_par: currentUser.id || currentUser.email,
        cree_par_name: currentUser.full_name || currentUser.email,
      }));
    }
  }, [currentUser]);

  // Auto-numérotation révision
  useEffect(() => {
    if (odcp?.id) return;
    base44.entities.ODCP.list('-created_date', 500).then(existing => {
      const nums = existing.map(o => {
        const m = (o.revision || o.numero || '').match(/ODCP-(\d+)/);
        return m ? parseInt(m[1]) : 0;
      });
      const next = (Math.max(0, ...nums) + 1).toString().padStart(4, '0');
      setForm(f => ({ ...f, revision: f.revision || `ODCP-${next}` }));
    });
  }, []);

  const h = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Recalcul montant_total = sommaire + bt_lies
  const recalcTotal = (lignes, btLies) => {
    // Recalculer chaque sous_total avant de sommer (sécurité)
    const calcST = (l) => {
      const qt  = parseFloat(String(l.quantite    ?? '').replace(',', '.')) || 0;
      const cu  = parseFloat(String(l.cout_unitaire ?? '').replace(',', '.')) || 0;
      const mg  = parseFloat(String(l.marge       ?? '').replace(',', '.')) || 0;
      const r   = qt * cu * (1 + mg / 100);
      return isNaN(r) ? 0 : r;
    };
    const sommaire = lignes.reduce((s, l) => s + (parseFloat(l.sous_total) || calcST(l)), 0);
    const bts = btLies.reduce((s, b) => s + (parseFloat(b.montant) || 0), 0);
    return sommaire + bts;
  };

  const handleLignesChange = (lignes) => {
    setForm(f => {
      const total = recalcTotal(lignes, f.bt_lies || []);
      return { ...f, lignes_sommaire: lignes, montant_base: lignes.reduce((s, l) => s + (parseFloat(l.sous_total) || 0), 0), montant_total: total };
    });
  };

  const handleBtLiesChange = (btLies) => {
    setForm(f => {
      const total = recalcTotal(f.lignes_sommaire || [], btLies);
      return { ...f, bt_lies: btLies, montant_total: total };
    });
  };

  // ── Gestion des lignes sommaire ──
  const calcSousTotal = (l) => {
    // Accepte string ET number — parseFloat('') = NaN → || 0
    const qt    = parseFloat(String(l.quantite    ?? '').replace(',', '.')) || 0;
    const cu    = parseFloat(String(l.cout_unitaire ?? '').replace(',', '.')) || 0;
    const marge = parseFloat(String(l.marge       ?? '').replace(',', '.')) || 0;
    const result = qt * cu * (1 + marge / 100);
    return isNaN(result) ? 0 : parseFloat(result.toFixed(4));
  };

  const updateLigne = (i, field, val) => {
    const lignes = [...(form.lignes_sommaire || [])];
    // Mettre à jour le champ
    lignes[i] = { ...lignes[i], [field]: val };
    // Recalculer sous_total pour CETTE ligne (avec toutes ses valeurs courantes)
    lignes[i].sous_total = calcSousTotal(lignes[i]);
    handleLignesChange(lignes);
  };

  // Sanitize: convert all numeric fields to numbers (never send empty strings)
  const sanitizeLignes = (lignes) => (lignes || []).map(l => ({
    ...l,
    quantite:      parseFloat(l.quantite) || 0,
    cout_unitaire: parseFloat(l.cout_unitaire) || 0,
    marge:         parseFloat(l.marge) || 0,
    sous_total:    parseFloat(l.sous_total) || 0,
  }));

  const addLigne = () => {
    const lignes = [...(form.lignes_sommaire || []), { description: '', quantite: '', unite: '', cout_unitaire: '', marge: '', sous_total: 0 }];
    handleLignesChange(lignes);
  };

  const removeLigne = (i) => {
    const lignes = (form.lignes_sommaire || []).filter((_, idx) => idx !== i);
    handleLignesChange(lignes);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const hasSignature = signaturesSecurisees.some(s => s.signed_at);
    // Payload complet — tous les champs critiques explicitement listés
    const payload = {
      ...form,
      responsable_nom:            form.responsable_nom            ?? '',
      responsable:                form.responsable_nom            ?? form.responsable ?? '',
      ordre_changement_contrat_principal: form.ordre_changement_contrat_principal ?? '',
      contrat:                    form.contrat                    ?? '',
      methode_comptable:          form.methode_comptable          ?? '',
      a_destinataire:             form.a_destinataire             ?? '',
      de_expediteur:              form.de_expediteur              ?? '',
      numero:                     form.revision                   || form.numero || '',
      revision:                   form.revision                   || form.numero || '',
      lignes_sommaire:            sanitizeLignes(form.lignes_sommaire),
      signatures_securisees:      signaturesSecurisees.map(s => ({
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
      linked_bt_id:               linkedBtId || '',
      linked_livrable_id:         linkedLivrableId || '',
      is_locked:                  hasSignature,
      locked_at:                  hasSignature ? (form.locked_at || new Date().toISOString()) : '',
      locked_by:                  form.cree_par_name || form.cree_par || '',
    };
    await onSave(sanitizeForm(payload));
    setSaving(false);
  };

  const methodes = dbLocale?.methodes_comptables || [];
  const impacts  = dbLocale?.impacts_echeancier  || [];

  // Filtre les BTs + Livrables du projet courant
  const btsDuProjet = allBTs.filter(bt => bt.projet_id === (form.projet_id || projetIdFixed));
  const livrablesDuProjet = allLivrables.filter(lv => lv.projet_id === (form.projet_id || projetIdFixed));

  return (
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* ── FLUX DE TRAVAIL (non imprimé PDF) ── */}
      <CollapsibleSection title="Flux de travail (non imprimé)" defaultOpen={false} icon={GitBranch} iconColor="text-indigo-600">
        <div className="mt-2">
          <p className="text-xs text-muted-foreground mb-3 italic">Cette section n'apparaît pas dans le PDF exporté.</p>
          <ODCPFluxTravail value={form.flux_travail} onChange={v => h('flux_travail', v)} isLocked={isLocked} />
        </div>
      </CollapsibleSection>

      {/* ── INFORMATIONS GÉNÉRALES ── */}
      <CollapsibleSection title="Informations générales" defaultOpen icon={FileSignature} iconColor="text-orange-500">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
          
          {/* Projet */}
          {!projetIdFixed ? (
            <div className="md:col-span-2">
              <label className={labelCls}>Projet</label>
              <ProjectSelect value={form.projet_id}
                onChange={(id, nom, numero) => setForm(f => ({ ...f, projet_id: id }))} />
            </div>
          ) : null}
          
           {/* Titre */}
             <div className="md:col-span-2">
            <label className={labelCls}>{t ? t('odcp.title') : 'Titre *'}</label>
           <TiptapEditor
               required
              value={form.titre}
             onChange={v => h('titre', v)}
             rows={2}
            placeholder={t ? t('odcp.title_placeholder') : "Titre de l'ODCP…"}
          />
          </div>       

          {/* Champ de révision */}
          <div>
            <RevisionField
              value={form.revision}
              prefix="ODCP"
              label="Numéro de révision"
              onChange={v => { h('revision', v); setRevError(''); }}
              error={revError}
            />
          </div>

          {/* Statut */}
          <div>
            <label className={labelCls}>Statut</label>
            <select value={form.statut} onChange={e => h('statut', e.target.value)} className={inputCls}>
              {STATUTS_ODCP.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>

          {/* Lieu */}
          <div>
            <label className={labelCls}>Lieu</label>
            <LieuDropdown value={form.lieu} onChange={v => h('lieu', v)}
              projet_id={form.projet_id || projetIdFixed} placeholder="Sélectionner ou ajouter…" />
          </div>

          {/* Contrat — dropdown avec ajout DB */}
          <div>
            <label className={labelCls}>Contrat</label>
            <div onMouseDown={e => e.preventDefault()}>
            <DbLocaleDropdown type="Contrat"
              value={form.contrat}
              onChange={v => h('contrat', v)}
              projet_id={form.projet_id || projetIdFixed}
            />
            </div>
          </div>

          {/* De / À */}
          <div>
            <label className={labelCls}>De (expéditeur)</label>
            <UserSelect value={form.de_expediteur} onChange={v => h('de_expediteur', v)} placeholder="Expéditeur…" />
          </div>
          <div>
            <label className={labelCls}>À (destinataire)</label>
            <UserSelect value={form.a_destinataire} onChange={v => h('a_destinataire', v)} placeholder="Destinataire…" />
          </div>
          
                {/* Responsable — DbLocale type='Responsable' */}
          <div>
            <label className={labelCls}>Responsable</label>
            <div onMouseDown={e => e.preventDefault()}>
            <DbLocaleDropdown
              type="Responsable"
              value={form.responsable_nom || ''}
              onChange={v => h('responsable_nom', v)}
              projet_id={form.projet_id || projetIdFixed}
              placeholder="Sélectionner ou ajouter un responsable…"
            />
            </div>
          </div>

          {/* Ordre de changement au contrat principal */}
          <div className="md:col-span-2">
            <label className={labelCls}>Ordre de changement au contrat principal</label>
            <input
              type="text"
              value={form.ordre_changement_contrat_principal ?? ''}
              onChange={e => h('ordre_changement_contrat_principal', e.target.value)}
              placeholder="Ex: OC-001, description courte…"
              className={inputCls}
            />
          </div>

          {/* Méthode comptable */}
          <div>
            <label className={labelCls}>Méthode comptable</label>
            <div onMouseDown={e => e.preventDefault()}>
            <DbLocaleDropdown
              type="MethodeComptable"
              value={form.methode_comptable || ''}
              onChange={v => h('methode_comptable', v)}
              projet_id={form.projet_id || projetIdFixed}
              placeholder="Sélectionner ou ajouter une méthode…"
            />
            </div>
          </div>
        </div>
      </CollapsibleSection>    

      {/* ── STATUT CHANTIER ── */}
      <CollapsibleSection title="Statut chantier" defaultOpen={false} icon={FileSignature} iconColor="text-green-600">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-3">
          <div>
            <label className={labelCls}>Exécuté</label>
            <YesNoToggle value={form.execute} onChange={v => h('execute', v)} />
          </div>
          <div>
            <label className={labelCls}>Changement de chantier</label>
            <YesNoToggle value={form.changement_sur_chantier} onChange={v => h('changement_sur_chantier', v)} />
          </div>
          <div>
            <label className={labelCls}>Payé en totalité</label>
            <YesNoToggle value={form.paye_en_totalite} onChange={v => h('paye_en_totalite', v)} />
          </div>
        </div>
      </CollapsibleSection>

      {/* ── DATES ── */}
      <CollapsibleSection title="Dates" defaultOpen icon={FileText} iconColor="text-blue-500">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
          <div>
            <label className={labelCls}>Date d'échéance</label>
            <input type="date" value={form.date_echeance} onChange={e => h('date_echeance', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Date d'envoi</label>
            <input type="date" value={form.date_envoi} onChange={e => h('date_envoi', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Date de création</label>
            <input
              type="date"
              value={form.date_creation ?? ''}
              onChange={e => h('date_creation', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Date de soumission</label>
            <input type="date" value={form.date_soumission} onChange={e => h('date_soumission', e.target.value)} className={inputCls} />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>Date de réception de l'ordre de changement signé</label>
            <input type="date" value={form.date_reception_ordre_signe} onChange={e => h('date_reception_ordre_signe', e.target.value)} className={inputCls} />
          </div>

          {/* Dates des étapes du flux */}
          {(form.flux_travail?.etapes || []).filter(e => e.date).length > 0 && (
            <div className="md:col-span-2 pt-2 border-t border-border">
              <p className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Dates du flux de travail
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {(form.flux_travail?.etapes || []).filter(e => e.date).map((e, i) => (
                  <div key={e.id || i} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-muted/40 text-xs">
                    <span className="font-medium text-foreground">{e.nom}</span>
                    <span className="text-muted-foreground">{e.date}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* ── DESCRIPTION & RÉFÉRENCE ── */}
      <CollapsibleSection title="Description et référence" defaultOpen icon={FileText} iconColor="text-gray-600">
        <div className="space-y-4 mt-2">
          <div>
            <label className={labelCls}>Description</label>
            <TiptapEditor value={form.description} onChange={v => h('description', v)} rows={4}
              placeholder="Description de l'ordre de changement…" />
          </div>
          <div>
            <label className={labelCls}>Référence</label>
            <TiptapEditor value={form.reference_texte} onChange={v => h('reference_texte', v)} rows={3}
              placeholder="Références contractuelles, articles, annexes…" />
          </div>
          <div>
            <label className={labelCls}>Commentaire</label>
            <TiptapEditor value={form.commentaire} onChange={v => h('commentaire', v)} rows={3}
              placeholder="Commentaire interne…" />
          </div>
        </div>
      </CollapsibleSection>

      {/* ── MONTANT & BT LIÉS ── */}
      <CollapsibleSection title="Montants et formulaires liés" defaultOpen icon={DollarSign} iconColor="text-primary">
        <div className="mt-3 space-y-5">

          {/* Tableau sommaire des coûts */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Sommaire des coûts</p>
            <div className="border border-border rounded-xl overflow-hidden">
              {/* Entêtes */}
              <div className="hidden md:grid text-xs font-semibold text-muted-foreground bg-muted/50 px-3 py-2 border-b border-border"
                style={{ gridTemplateColumns: '2rem 3fr 1fr 1.5fr 1.5fr 1.5fr 1.5fr auto' }}>
                <span>N°</span>
                <span>Description</span>
                <span>Qté</span>
                <span>Unité</span>
                <span>Coût/unité</span>
                <span>Marge %</span>
                <span className="text-right">Sous-total</span>
                <span></span>
              </div>

              {(form.lignes_sommaire || []).length === 0 && (
                <p className="px-4 py-4 text-sm text-muted-foreground italic text-center">Aucune ligne — cliquez sur "+ Ajouter une ligne"</p>
              )}

              {(form.lignes_sommaire || []).map((l, i) => (
                <div key={i} className="border-b border-border/60 last:border-0 px-3 py-2">
                  {/* Mobile: stacked / Desktop: grid */}
                  <div className="grid gap-1.5 items-center"
                    style={{ gridTemplateColumns: '2rem 3fr 1fr 1.5fr 1.5fr 1.5fr 1.5fr auto' }}>
                    <span className="text-xs font-bold text-muted-foreground">{i + 1}</span>
                    <input
                      value={l.description || ''}
                      onChange={e => updateLigne(i, 'description', e.target.value)}
                      placeholder="Description…"
                      className={inputCls}
                    />
                    <input
                      type="number" min="0" step="any"
                      value={l.quantite || ''}
                      onChange={e => updateLigne(i, 'quantite', e.target.value)}
                      placeholder="Qté"
                      className={inputCls}
                    />
                    <select
                      value={l.unite || ''}
                      onChange={e => updateLigne(i, 'unite', e.target.value)}
                      className={inputCls}
                    >
                      <option value="">—</option>
                      <option value="mm">Millimètre (mm)</option>
                      <option value="m">Mètre (m)</option>
                      <option value="ml">Mètre linéaire (ml)</option>
                      <option value="m2">Mètre carré (m2)</option>
                      <option value="m3">Mètre cube (m3)</option>
                      <option value="kg">Kilogramme (kg)</option>
                      <option value="t">Tonne (t)</option>
                      <option value="L">Litre (L)</option>
                      <option value="sac">Sac</option>
                      <option value="rouleau">Rouleau</option>
                      <option value="feuille">Feuille</option>
                      <option value="panneau">Panneau</option>
                      <option value="pièce">Pièce</option>
                      <option value="unité">Unité</option>
                      <option value="lot">Lot</option>
                    </select>
                    <input
                      type="number" min="0" step="0.01"
                      value={l.cout_unitaire || ''}
                      onChange={e => updateLigne(i, 'cout_unitaire', e.target.value)}
                      placeholder="0.00"
                      className={inputCls}
                    />
                    <input
                      type="number" min="0" max="100" step="0.1"
                      value={l.marge || ''}
                      onChange={e => updateLigne(i, 'marge', e.target.value)}
                      placeholder="%"
                      className={inputCls}
                    />
                    <div className="text-right text-sm font-semibold text-primary px-1">
                      {(l.sous_total || 0).toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 2 })}
                    </div>
                    <button type="button" onClick={() => removeLigne(i)}
                      className="p-1.5 rounded hover:bg-destructive/10 text-destructive flex-shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Sous-total sommaire */}
              {(form.lignes_sommaire || []).length > 0 && (
                <div className="px-3 py-2 bg-muted/30 flex justify-end border-t border-border">
                  <span className="text-xs font-semibold text-muted-foreground mr-3">Sous-total sommaire :</span>
                  <span className="text-sm font-bold text-primary">
                    {(form.lignes_sommaire || []).reduce((s, l) => s + (parseFloat(l.sous_total) || 0), 0)
                      .toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 2 })}
                  </span>
                </div>
              )}
            </div>

            <button type="button" onClick={addLigne}
              className="mt-2 flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5 transition-colors">
              <Plus className="w-3.5 h-3.5" /> Ajouter une ligne
            </button>
          </div>
                 
          {/* BT liés */}
          <ODCPBTLinker
            btLies={form.bt_lies}
            allBTs={btsDuProjet}
            allLivrables={livrablesDuProjet}
            onChange={handleBtLiesChange}
            montantBase={(form.lignes_sommaire || []).reduce((s, l) => s + (parseFloat(l.sous_total) || 0), 0)}
          />

          {/* Total général */}
          <div>
            <label className={labelCls}>Montant total (calculé automatiquement)</label>
            <input readOnly value={form.montant_total.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD' })}
              className={`${inputCls} bg-muted font-semibold text-primary cursor-not-allowed`} />
          </div>
        </div>
      </CollapsibleSection>

      {/* ── PIÈCES JOINTES ── */}
      <CollapsibleSection title="Pièces jointes" defaultOpen={false} icon={Paperclip} iconColor="text-amber-600">
        <div className="mt-2">
          <PiecesJointesModule value={form.pieces_jointes} onChange={v => h('pieces_jointes', v)} />
        </div>
      </CollapsibleSection>

      {/* ── SIGNATURES ── */}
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
             {/* ── STATUT FORMULAIRE ── */}
      <CollapsibleSection title="Statut du formulaire" defaultOpen={false} icon={FileText} iconColor="text-gray-600">
        <div className="mt-2">
          <StatutFormulaireModule
            value={form.statut_formulaire}
            onChange={v => h('statut_formulaire', v)}
          />
        </div>
      </CollapsibleSection>

      {/* Actions */}
        {/* Lier un document — optionnel, filtré par même projet */}
        <LinkedDocumentPicker
          projetId={form.projet_id || projetIdFixed || ''}
          linkedBtId={linkedBtId}
          setLinkedBtId={setLinkedBtId}
          linkedLivrableId={linkedLivrableId}
          setLinkedLivrableId={setLinkedLivrableId}
          allBTs={allBTs || []}
          allLivrables={allLivrables || []}
          hideOdcp
        />
      <div className="flex gap-2 justify-end pt-2 border-t border-border">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors"
        >
          {t ? t('common.cancel') : 'Annuler'}
        </button>

        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium disabled:opacity-50"
        >
          {saving ? (t ? t('common.saving') : 'Enregistrement…') : (t ? t('common.save') : 'Enregistrer')}
        </button>
      </div>
    </form>
  );
}