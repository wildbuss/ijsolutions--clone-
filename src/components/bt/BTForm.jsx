import React, { useState, useEffect } from 'react';
import { stripHtmlTags } from '../../lib/htmlUtils';
import {
  Plus, Trash2, ClipboardList, HardHat, Truck, Package,
  MessageSquare, Paperclip, PenTool, Upload, X, FileText, Calculator
} from 'lucide-react';
import CollapsibleSection from '../shared/CollapsibleSection';
import RevisionField from '../shared/RevisionField';
import PiecesJointesModule from '../shared/PiecesJointesModule';
import StatutFormulaireModule from '../shared/StatutFormulaireModule';
import LieuDropdown from '../common/LieuDropdown';
import DbLocaleDropdown from '../shared/DbLocaleDropdown';
import TiptapEditor from '../shared/TiptapEditor';
import RichTextEditor from '../shared/RichTextEditor';
import FormTitleEditor from '../shared/FormTitleEditor';
import { base44 } from '@/api/base44Client';
import { useApp } from '@/lib/AppContext';
import ProjectSelect from '../common/ProjectSelect';
import { exportBTPDF } from '../../lib/pdf/pdfBT';
import { notify } from '../../lib/useNotifications';
import SignatureBlock from '../signature/SignatureBlock';
import LockBanner from '../signature/LockBanner';
import { useMetiers, useEquipements, useMateriaux, usePrimes, useTypesTemps } from '../../hooks/useParametres';
import LinkedDocumentPicker from '../shared/LinkedDocumentPicker';
import { sanitizeForm } from '../../lib/sanitizeForm';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

const STATUTS_BT = [
  { value: 'en_finalisation', label: 'En finalisation' },
  { value: 'pret_revision', label: 'Prêt pour révision' },
  { value: 'ferme', label: 'Fermé' },
];

const METEO_CONDITIONS = ['Ensoleillé', 'Nuageux', 'Pluie légère', 'Pluie forte', 'Neige', 'Verglas'];
const METEO_VENTS = ['Calme', 'Modéré', 'Fort'];

const fmt = (n) => (n || 0).toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ── Calculs ──
const calcMOSousTotal = (row) => {
  const heures = parseFloat(row.heures) || 0;
  const taux_hr = parseFloat(row.taux_hr) || 0;
  const multiplicateur = parseFloat(row.multiplicateur) || 1;
  const prime_montant = parseFloat(row.prime_montant) || 0;
  return heures * taux_hr * multiplicateur + prime_montant;
};

const calcMachinSousTotal = (row) => {
  const quantite = parseFloat(row.quantite) || 0;
  const taux = parseFloat(row.taux) || 0;
  return quantite * taux;
};

const calcMatSousTotal = (row) => {
  const quantite = parseFloat(row.quantite) || 0;
  const prix_unitaire = parseFloat(row.prix_unitaire) || 0;
  return quantite * prix_unitaire;
};

// ── Combobox générique avec création inline ──
function Combobox({ value, options, displayKey, onChange, placeholder }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState({});
  const inputRef = useState(null);
  const ref = { current: null };

  const filtered = (options || []).filter(o =>
    (o[displayKey] || o).toLowerCase().includes(search.toLowerCase())
  );
  const displayVal = value || '';

  const handleFocus = (e) => {
    const rect = e.target.getBoundingClientRect();
    setDropdownStyle({
      position: 'fixed',
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
    });
    setOpen(true);
    setSearch('');
  };

  return (
    <div className="relative">
      <input
        value={search || displayVal}
        onFocus={handleFocus}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={e => { setSearch(e.target.value); setOpen(true); }}
        placeholder={placeholder}
        className={inputCls}
      />
      {open && (
        <div style={dropdownStyle} className="bg-card border border-border rounded-lg shadow-xl max-h-48 overflow-y-auto">
          {filtered.map((opt, i) => {
            const label = displayKey ? opt[displayKey] : opt;
            return (
              <button key={i} type="button"
                onMouseDown={() => { onChange(opt); setSearch(''); setOpen(false); }}
                className="w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors">
                {label}
              </button>
            );
          })}
          {search && !filtered.some(o => (displayKey ? o[displayKey] : o) === search) && (
            <button type="button"
              onMouseDown={() => { onChange({ [displayKey]: search, _new: true }); setSearch(''); setOpen(false); }}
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
// ── Ligne Main d'œuvre ──
function MORow({ row, onChange, onRemove, metiers, primes, typesTemps, users }) {
  const handleMetier = async (opt) => {
    let metierData = {};
    if (opt._new) {
      const created = await base44.entities.Metier.create({ nom: opt.nom, taux_hr: 0, actif: true });
      metierData = { metier_id: created.id, metier_titre: opt.nom, taux_hr: 0 };
    } else {
      metierData = {
        metier_id: opt.id,
        metier_titre: opt.nom,
        taux_hr: opt.taux_hr || 0,
        prime_montant: opt.prime_defaut || row.prime_montant || 0,
        multiplicateur: opt.type_temps_defaut === 'Overtime' ? 1.5
          : opt.type_temps_defaut === 'Double' ? 2.0
          : row.multiplicateur || 1,
        type_temps_nom: opt.type_temps_defaut || row.type_temps_nom || '',
      };
    }
    onChange({ ...row, ...metierData });
  };

  const handlePrime = async (opt) => {
    let primeData = {};
    if (opt._new) {
      const created = await base44.entities.Prime.create({ nom: opt.nom, montant: 0, actif: true });
      primeData = { prime_id: created.id, prime_nom: opt.nom, prime_montant: 0 };
    } else {
      primeData = { prime_id: opt.id, prime_nom: opt.nom, prime_montant: opt.montant || 0 };
    }
    onChange({ ...row, ...primeData });
  };

  const handleTypeTemps = async (opt) => {
    let ttData = {};
    if (opt._new) {
      const created = await base44.entities.TypeTemps.create({ nom: opt.nom, multiplicateur: 1, actif: true });
      ttData = { type_temps_id: created.id, type_temps_nom: opt.nom, multiplicateur: 1 };
    } else {
      ttData = { type_temps_id: opt.id, type_temps_nom: opt.nom, multiplicateur: opt.multiplicateur || 1 };
    }
    onChange({ ...row, ...ttData });
  };

  return (
    <div className="grid gap-1.5 items-start text-sm py-2 border-b border-border/50 last:border-0"
      style={{ gridTemplateColumns: '2fr 2fr 2fr 2fr 1fr auto' }}>
      {/* Employé */}
      <div>
        {users.length > 0
          ? <select value={row.employe || ''} onChange={e => onChange({ ...row, employe: e.target.value })} className={inputCls}>
              <option value="">—</option>
              {users.map(u => <option key={u.id} value={u.full_name || u.email}>{u.full_name || u.email}</option>)}
            </select>
          : <input value={row.employe || ''} onChange={e => onChange({ ...row, employe: e.target.value })} placeholder="Employé" className={inputCls} />
        }
      </div>
      {/* Métier */}
      <Combobox
        value={row.metier_titre || ''}
        options={metiers}
        displayKey="nom"
        onChange={handleMetier}
        placeholder="Métier…"
      />
      {/* Prime */}
      <Combobox
        value={row.prime_nom || ''}
        options={primes}
        displayKey="nom"
        onChange={handlePrime}
        placeholder="Prime…"
      />
      {/* Type de temps */}
      <Combobox
        value={row.type_temps_nom || ''}
        options={typesTemps}
        displayKey="nom"
        onChange={handleTypeTemps}
        placeholder="Type temps…"
      />
      {/* Heures */}
      <input type="number" min="0" step="0.5"
        value={row.heures || ''}
        onChange={e => {
          const heures = parseFloat(e.target.value) || 0;
          onChange({ ...row, heures });
        }}
        placeholder="H."
        className={inputCls} />
      <button type="button" onClick={onRemove} className="p-1.5 rounded hover:bg-destructive/10 text-destructive">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
// ── Ligne Machinerie ──
function MachinRow({ row, onChange, onRemove, equipements }) {
  const handleEquip = async (opt) => {
    let eqData = {};
    if (opt._new) {
      const created = await base44.entities.Equipement.create({ nom: opt.nom, unite: 'Heure', taux: 0, actif: true });
      eqData = { equipement_id: created.id, equipement_nom: opt.nom, unite: 'Heure', taux: 0 };
    } else {
      const taux = opt.taux || opt.taux_heure || 0;
      const unite = opt.unite || 'Heure';
      eqData = { equipement_id: opt.id, equipement_nom: opt.nom, unite, taux };
    }
    onChange({ ...row, ...eqData });
  };

  const handleUniteChange = async (unite) => {
    let taux = row.taux;
    if (row.equipement_id) {
      const eq = equipements.find(e => e.id === row.equipement_id);
      if (eq) {
        taux = unite === 'Heure' ? (eq.taux_heure || eq.taux || 0)
          : unite === 'Jour' ? (eq.taux_jour || eq.taux || 0)
          : unite === 'Semaine' ? (eq.taux_semaine || eq.taux || 0)
          : (eq.taux_mois || eq.taux || 0);
      }
    }
    onChange({ ...row, unite, taux });
  };

  return (
    <div className="grid gap-1.5 items-start text-sm py-2 border-b border-border/50 last:border-0"
      style={{ gridTemplateColumns: '3fr 2fr 2fr auto' }}>
      <Combobox value={row.equipement_nom || ''} options={equipements} displayKey="nom" onChange={handleEquip} placeholder="Équipement…" />
      <select value={row.unite || 'Heure'} onChange={e => handleUniteChange(e.target.value)} className={inputCls}>
        {['Heure', 'Jour', 'Semaine', 'Mois'].map(u => <option key={u} value={u}>{u}</option>)}
      </select>
      <input type="number" min="0" step="0.5" value={row.quantite || ''} onChange={e => {
        const quantite = parseFloat(e.target.value) || 0;
        onChange({ ...row, quantite });
      }} placeholder="Qté" className={inputCls} />
      <button type="button" onClick={onRemove} className="p-1.5 rounded hover:bg-destructive/10 text-destructive">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
// ── Ligne Matériaux ──
function MatRow({ row, onChange, onRemove, materiaux }) {
  const handleMat = async (opt) => {
    let matData = {};
    if (opt._new) {
      const created = await base44.entities.Materiau.create({ nom: opt.nom, unite: '', prix_unitaire: 0, actif: true });
      matData = { materiau_id: created.id, materiau_nom: opt.nom, unite: '', prix_unitaire: 0 };
    } else {
      matData = { materiau_id: opt.id, materiau_nom: opt.nom, unite: opt.unite || '', prix_unitaire: opt.prix_unitaire || 0 };
    }
    onChange({ ...row, ...matData });
  };

  // Unités disponibles : d'abord l'unité configurée sur le matériau sélectionné,
  // puis les unités distinctes de tous les matériaux, puis unités standard
  const selectedMat = materiaux.find(m => m.id === row.materiau_id);
  const dbUnites = [...new Set(materiaux.map(m => m.unite).filter(Boolean))];
  const standardUnites = ['m', 'm²', 'm³', 'kg', 'tonne', 'l', 'unité', 'pièce', 'heure', 'jour', 'forfait'];
  const allUnites = [...new Set([
    ...(selectedMat?.unite ? [selectedMat.unite] : []),
    ...dbUnites,
    ...standardUnites,
  ])];

  return (
    <div className="grid gap-1.5 items-start text-sm py-2 border-b border-border/50 last:border-0"
      style={{ gridTemplateColumns: '3fr 2fr 2fr auto' }}>
      <Combobox value={row.materiau_nom || ''} options={materiaux} displayKey="nom" onChange={handleMat} placeholder="Matériau…" />
      <select
        value={row.unite || ''}
        onChange={e => onChange({ ...row, unite: e.target.value })}
        className={inputCls}
      >
        <option value="">— Unité —</option>
        {allUnites.map(u => <option key={u} value={u}>{u}</option>)}
      </select>
      <input type="number" min="0" step="0.5" value={row.quantite || ''} onChange={e => {
        const quantite = parseFloat(e.target.value) || 0;
        onChange({ ...row, quantite });
      }} placeholder="Qté" className={inputCls} />
      <button type="button" onClick={onRemove} className="p-1.5 rounded hover:bg-destructive/10 text-destructive">
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
// ── Récapitulatif BT ──
function Recapitulatif({ totalMO, totalMachin, totalMat }) {
  const sousTotal = totalMO + totalMachin + totalMat;
  return (
    <div className="bg-muted/30 rounded-xl border border-border overflow-hidden">
      <div className="px-4 py-2.5 bg-muted/50 border-b border-border">
        <span className="text-sm font-bold text-foreground uppercase tracking-wide">Récapitulatif BT</span>
      </div>
      <div className="p-4 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Main d'œuvre :</span>
          <span className="font-medium">{fmt(totalMO)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Équipements :</span>
          <span className="font-medium">{fmt(totalMachin)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Matériaux :</span>
          <span className="font-medium">{fmt(totalMat)}</span>
        </div>
        <div className="flex justify-between font-bold text-base text-primary border-t border-border pt-2 mt-2">
          <span>TOTAL BT :</span>
          <span>{fmt(sousTotal)}</span>
        </div>
      </div>
    </div>
  );
}

// ── Composant principal ──
export default function BTForm({ bt, projets, projetIdFixed, dbLocale, allODCPs, onSave, onCancel, t }) {
  const { users, currentUser } = useApp();
  const { items: metiers } = useMetiers();
  const { items: equipements } = useEquipements();
  const { items: materiaux } = useMateriaux();
  const { items: primes } = usePrimes();
  const { items: typesTemps } = useTypesTemps();

  const [saving, setSaving] = useState(false);
  const [revError, setRevError] = useState('');
  const [signaturesSecurisees, setSignaturesSecurisees] = useState(bt?.signatures_securisees || []);
  // Re-sync signatures quand bt est rechargé depuis DB
  useEffect(() => {
    if (bt?.signatures_securisees) {
      setSignaturesSecurisees(bt.signatures_securisees);
    }
  }, [bt?.id]);
  // FIX: charger données complètes depuis DB à l'ouverture
  const _dbLoadedRef = React.useRef(false);
  useEffect(() => {
    if (!bt?.id || _dbLoadedRef.current) return;
    _dbLoadedRef.current = true;
    base44.entities.BonTravail.get(bt.id).then(full => {
      if (!full) return;
      if (full.signatures_securisees?.length) setSignaturesSecurisees(full.signatures_securisees);
      setForm(f => ({
        ...f,
        projet_id:        full.projet_id        || f.projet_id,
        projet_nom:       full.projet_nom        || f.projet_nom,
        revision:         full.revision          || f.revision,
        titre:            full.titre             || f.titre,
        statut:           full.statut            || f.statut,
        lieu:             full.lieu              || f.lieu,
        contrat:          full.contrat           || f.contrat,
        commande_par:     full.commande_par       || f.commande_par,
        date_travaux:     full.date_travaux       || f.date_travaux,
        effectue_le:      full.effectue_le        || f.effectue_le,
        description:      full.description       !== undefined ? full.description       : f.description,
        commentaires:     full.commentaires      !== undefined ? full.commentaires      : f.commentaires,
        meteo:            full.meteo             ?? f.meteo,
        lignes_main_oeuvre:  full.lignes_main_oeuvre  ?? f.lignes_main_oeuvre,
        lignes_machinerie:   full.lignes_machinerie   ?? f.lignes_machinerie,
        lignes_materiaux:    full.lignes_materiaux    ?? f.lignes_materiaux,
        pieces_jointes:      full.pieces_jointes      ?? f.pieces_jointes,
        statut_formulaire:   full.statut_formulaire   || f.statut_formulaire,
      }));
    }).catch(() => {});
  }, [bt?.id]);

  const isLocked = bt?.is_locked === true;

  const [form, setForm] = useState({
    projet_id: bt?.projet_id || projetIdFixed || '',
    projet_nom: bt?.projet_nom || '',
    revision: bt?.revision || bt?.numero || '',
    titre: bt?.titre || '',
    statut: bt?.statut || 'en_finalisation',
    lieu: bt?.lieu || '',
    contrat: bt?.contrat || '',
    commande_par: bt?.commande_par || '',
    date_travaux: bt?.date_travaux || new Date().toISOString().slice(0, 10),
    effectue_le: bt?.effectue_le || '',
    reference_mode: bt?.reference_mode || 'description',
    reference_description: bt?.reference_description || '',
    reference_odcp_id: bt?.reference_odcp_id || '',
    description: bt?.description || '',
    meteo: bt?.meteo || { temperature: '', conditions: 'Ensoleillé', vent: 'Calme' },
    lignes_main_oeuvre: bt?.lignes_main_oeuvre || [],
    lignes_machinerie: bt?.lignes_machinerie || [],
    lignes_materiaux: bt?.lignes_materiaux || [],
    total_main_oeuvre: bt?.total_main_oeuvre || 0,
    total_machinerie: bt?.total_machinerie || 0,
    total_materiaux: bt?.total_materiaux || 0,
    sous_total: bt?.sous_total || 0,
    montant_total: bt?.montant_total || 0,
    commentaires: bt?.commentaires || '',
    pieces_jointes: bt?.pieces_jointes || [],
    statut_formulaire: bt?.statut_formulaire || 'brouillon',
  });
  const [linkedOdcpId, setLinkedOdcpId]         = useState(bt?.linked_odcp_id || '');
  const [linkedLivrableId, setLinkedLivrableId] = useState(bt?.linked_livrable_id || '');

  // Auto-remplir commandé par
  useEffect(() => {
    if (currentUser && !form.commande_par) {
      setForm(f => ({ ...f, commande_par: currentUser.full_name || currentUser.email }));
    }
  }, [currentUser]);

  // Auto-numérotation révision BT-XXX
  useEffect(() => {
    if (!bt?.id) {
      base44.entities.BonTravail.list('-created_date', 500).then(existing => {
        const nums = existing.map(b => {
          const m = (b.revision || b.numero || '').match(/BT-(\d+)/);
          return m ? parseInt(m[1]) : 0;
        });
        const next = (Math.max(0, ...nums) + 1).toString().padStart(4, '0');
        setForm(f => ({ ...f, revision: f.revision || `BT-${next}`, numero: f.numero || `BT-${next}` }));
      });
    }
  }, []);

  // Recalcul automatique des totaux à chaque changement de lignes (sans boucle infinie)
  useEffect(() => {
    const totalMO = (form.lignes_main_oeuvre || []).reduce((s, r) => s + calcMOSousTotal(r), 0);
    const totalMachin = (form.lignes_machinerie || []).reduce((s, r) => s + calcMachinSousTotal(r), 0);
    const totalMat = (form.lignes_materiaux || []).reduce((s, r) => s + calcMatSousTotal(r), 0);
    const sousTotal = totalMO + totalMachin + totalMat;
    // Évite une mise à jour si les valeurs sont identiques (prévient la boucle infinie)
    setForm(f => {
      if (
        f.total_main_oeuvre === totalMO &&
        f.total_machinerie === totalMachin &&
        f.total_materiaux === totalMat &&
        f.sous_total === sousTotal &&
        f.montant_total === sousTotal
      ) return f;
      return { ...f, total_main_oeuvre: totalMO, total_machinerie: totalMachin, total_materiaux: totalMat, sous_total: sousTotal, montant_total: sousTotal };
    });
  }, [form.lignes_main_oeuvre, form.lignes_machinerie, form.lignes_materiaux]);

  const handle = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const updateSection = (section, i, val) => setForm(f => {
    const arr = [...f[section]]; arr[i] = val; return { ...f, [section]: arr };
  });
  const addRow = (section, defaults) => setForm(f => ({ ...f, [section]: [...(f[section] || []), defaults] }));
  const removeRow = (section, i) => setForm(f => ({ ...f, [section]: f[section].filter((_, idx) => idx !== i) }));



  const projetODCPs = (allODCPs || []).filter(o => o.projet_id === (form.projet_id || projetIdFixed));
  const contrats = dbLocale?.contrats || [];
  const hasSignature = signaturesSecurisees.some(s => s.signed_at);

  const totalMO = form.total_main_oeuvre;
  const totalMachin = form.total_machinerie;
  const totalMat = form.total_materiaux;

  const submit = async (e) => {
    e.preventDefault();
    if (isLocked) return;
    setSaving(true);
    const now = new Date().toISOString();
    const dataToSave = {
      ...form,
      linked_odcp_id:     linkedOdcpId || '',
      linked_livrable_id: linkedLivrableId || '',
      signatures_securisees: signaturesSecurisees,
      is_locked: hasSignature,
      locked_at: hasSignature ? now : (form.locked_at || ''),
      locked_by: hasSignature ? (form.commande_par || 'Utilisateur') : (form.locked_by || ''),
    };
    await onSave(sanitizeForm(dataToSave));
    setSaving(false);
  };

  const handlePDF = async () => {
    const projet = projets.find(p => p.id === (form.projet_id || projetIdFixed));
    await exportBTPDF(form, projet?.nom || projet?.name || form.projet_nom || '', projet?.numero || form.numero_projet || '');
    notify('PDF BT exporté !', 'success');
  };

  return (
    <form onSubmit={submit} className="space-y-4">

      {isLocked && <LockBanner locked_at={bt?.locked_at} locked_by={bt?.locked_by} />}

      {/* Section 1 — Infos générales */}
      <CollapsibleSection title="Informations générales" defaultOpen={true} icon={ClipboardList} iconColor="text-blue-600">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
          {!projetIdFixed && (
            <div className="md:col-span-3">
              <label className={labelCls}>Projet *</label>
              <ProjectSelect value={form.projet_id}
                onChange={(id, nom, numero) => setForm(f => ({ ...f, projet_id: id, projet_nom: nom, numero_projet: numero }))} />
            </div>
          )}
          <div className="md:col-span-3">
            <div className="flex items-center justify-between mb-1">
              <label className={labelCls + " mb-0"}>Titre *</label>
              <div className="flex items-center gap-2">
                {form.projet_nom && (
                  <span className="text-xs text-muted-foreground font-medium truncate max-w-[180px]">{form.projet_nom}</span>
                )}
                {form.revision && (
                  <span className="px-3 py-1 rounded-lg bg-muted border border-border text-xs font-semibold text-foreground whitespace-nowrap">
                    Rév. {form.revision}
                  </span>
                )}
              </div>
            </div>
            <TiptapEditor value={form.titre} onChange={v => handle('titre', v)} rows={2} placeholder="Titre BT…" />
          </div>
          <div>
            <RevisionField
              value={form.revision}
              prefix="BT"
              onChange={v => { handle('revision', v); setRevError(''); }}
              error={revError}
            />
          </div>
          <div>
            <label className={labelCls}>Statut</label>
            <select value={form.statut} onChange={e => handle('statut', e.target.value)} className={inputCls}>
              {STATUTS_BT.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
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
            <label className={labelCls}>Lieu</label>
            <LieuDropdown value={form.lieu} onChange={v => handle('lieu', v)}
              projet_id={form.projet_id || projetIdFixed} placeholder="Sélectionner ou ajouter…" />
          </div>
          <div>
            <label className={labelCls}>Commandé par</label>
            <input value={form.commande_par} readOnly className={`${inputCls} bg-muted cursor-not-allowed text-muted-foreground`} />
          </div>
          <div>
            <label className={labelCls}>Date des travaux</label>
            <input type="date" value={form.date_travaux} onChange={e => handle('date_travaux', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Effectué le</label>
            <input type="date" value={form.effectue_le} onChange={e => handle('effectue_le', e.target.value)} className={inputCls} />
          </div>

          {/* Numéro de référence — 2 modes */}
          <div className="md:col-span-3">
            <label className={labelCls}>Numéro de référence</label>
            <div className="flex gap-3 mb-2">
              {[
                { v: 'description', label: 'Description libre' },
                { v: 'odcp', label: 'Lien ODCP' },
              ].map(opt => (
                <label key={opt.v} className="flex items-center gap-1.5 cursor-pointer text-sm">
                  <input type="radio" checked={form.reference_mode === opt.v}
                    onChange={() => handle('reference_mode', opt.v)} className="accent-primary" />
                  {opt.label}
                </label>
              ))}
            </div>
            {form.reference_mode === 'description' ? (
              <TiptapEditor value={form.reference_description} onChange={v => handle('reference_description', v)}
                rows={3} placeholder="Description de la référence…" />
            ) : (
              <select value={form.reference_odcp_id} onChange={e => handle('reference_odcp_id', e.target.value)} className={inputCls}>
                <option value="">— Sélectionner un ODCP —</option>
                {projetODCPs.map(o => (
                  <option key={o.id} value={o.id}>
                    {o.numero || o.id} · {o.titre} {o.date_soumission ? `· ${o.date_soumission}` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Description */}
          <div className="md:col-span-3">
            <label className={labelCls}>Description des travaux</label>
            <TiptapEditor value={form.description} onChange={v => handle('description', v)} rows={5} placeholder="Décrire les travaux effectués…" />
          </div>
        </div>

        {/* Météo */}
        <div className="mt-4 bg-muted/40 rounded-xl p-4">
          <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Conditions météo</p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Température (°C)</label>
              <input type="number" value={form.meteo.temperature || ''} onChange={e => handle('meteo', { ...form.meteo, temperature: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Conditions</label>
              <select value={form.meteo.conditions} onChange={e => handle('meteo', { ...form.meteo, conditions: e.target.value })} className={inputCls}>
                {METEO_CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Vent</label>
              <select value={form.meteo.vent} onChange={e => handle('meteo', { ...form.meteo, vent: e.target.value })} className={inputCls}>
                {METEO_VENTS.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </div>
        </div>
      </CollapsibleSection>

  {/* Section 2 — Main-d'œuvre */}
<CollapsibleSection icon={HardHat} iconColor="text-orange-600" title="Main-d'œuvre" defaultOpen={false}>
  <div className="space-y-1 mt-1">
    {form.lignes_main_oeuvre.length > 0 && (
      <div
        className="text-xs font-medium text-muted-foreground pb-2 border-b border-border"
        style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 2fr 2fr 1fr auto', gap: '6px' }}
      >
        <span>Employé(e)</span>
        <span>Métier</span>
        <span>Prime</span>
        <span>Type de temps</span>
        <span>Heures</span>
        <span></span>
      </div>
    )}

    {form.lignes_main_oeuvre.map((row, i) => (
      <MORow
        key={i}
        row={row}
        onChange={v => updateSection('lignes_main_oeuvre', i, { ...v, sous_total: calcMOSousTotal(v) })}
        onRemove={() => removeRow('lignes_main_oeuvre', i)}
        metiers={metiers}
        primes={primes}
        typesTemps={typesTemps}
        users={users}
      />
    ))}

    <button
      type="button"
      onClick={() =>
        addRow('lignes_main_oeuvre', {
          employe: '',
          metier_id: '',
          metier_titre: '',
          taux_hr: 0,
          heures: 0,
          prime_id: '',
          prime_nom: '',
          prime_montant: 0,
          type_temps_id: '',
          type_temps_nom: '',
          multiplicateur: 1,
          sous_total: 0,
        })
      }
      className="mt-2 flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5"
    >
      <Plus className="w-3 h-3" /> Ajouter un travailleur
    </button>
  </div>
</CollapsibleSection>

{/* Section 3 — Équipements */}
<CollapsibleSection icon={Truck} iconColor="text-teal-600" title="Équipements" defaultOpen={false}>
  <div className="space-y-1 mt-1">
    {form.lignes_machinerie.length > 0 && (
      <div
        className="text-xs font-medium text-muted-foreground pb-2 border-b border-border"
        style={{ display: 'grid', gridTemplateColumns: '3fr 2fr 2fr auto', gap: '6px' }}
      >
        <span>Équipement</span>
        <span>Unité</span>
        <span>Qté</span>
        <span></span>
      </div>
    )}

    {form.lignes_machinerie.map((row, i) => (
      <MachinRow
        key={i}
        row={row}
        onChange={v => updateSection('lignes_machinerie', i, { ...v, sous_total: calcMachinSousTotal(v) })}
        onRemove={() => removeRow('lignes_machinerie', i)}
        equipements={equipements}
      />
    ))}

    <button
      type="button"
      onClick={() =>
        addRow('lignes_machinerie', {
          equipement_id: '',
          equipement_nom: '',
          unite: 'Heure',
          taux: 0,
          quantite: 0,
          sous_total: 0,
        })
      }
      className="mt-2 flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5"
    >
      <Plus className="w-3 h-3" /> Ajouter un équipement
    </button>
  </div>
</CollapsibleSection>

{/* Section 4 — Matériaux */}
<CollapsibleSection icon={Package} iconColor="text-purple-600" title="Matériaux" defaultOpen={false}>
  <div className="space-y-1 mt-1">
    {form.lignes_materiaux.length > 0 && (
      <div
        className="text-xs font-medium text-muted-foreground pb-2 border-b border-border"
        style={{ display: 'grid', gridTemplateColumns: '3fr 2fr 2fr auto', gap: '6px' }}
      >
        <span>Matériau</span>
        <span>Unité</span>
        <span>Quantité</span>
        <span></span>
      </div>
    )}

    {form.lignes_materiaux.map((row, i) => (
      <MatRow
        key={i}
        row={row}
        onChange={v => updateSection('lignes_materiaux', i, { ...v, sous_total: calcMatSousTotal(v) })}
        onRemove={() => removeRow('lignes_materiaux', i)}
        materiaux={materiaux}
      />
    ))}

    <button
      type="button"
      onClick={() =>
        addRow('lignes_materiaux', {
          materiau_id: '',
          materiau_nom: '',
          unite: '',
          prix_unitaire: 0,
          quantite: 0,
          sous_total: 0,
        })
      }
      className="mt-2 flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-dashed border-primary text-primary hover:bg-primary/5"
    >
      <Plus className="w-3 h-3" /> Ajouter un matériau
    </button>
  </div>
</CollapsibleSection>      
      
      {/* Récapitulatif des totaux masqué — les prix ne doivent pas apparaître dans les BT standards */}

      {/* Section 6 — Commentaires */}
      <CollapsibleSection icon={MessageSquare} iconColor="text-blue-500" title="Commentaires" defaultOpen={false}>
        <div className="mt-2">  
          <TiptapEditor value={form.commentaires} onChange={v => handle('commentaires', v)} rows={5} placeholder="Commentaires additionnels…" />
        </div>
      </CollapsibleSection>

      {/* Section 7 — Pièces jointes */}
      <CollapsibleSection icon={Paperclip} iconColor="text-amber-600" title="Pièces jointes" defaultOpen={false}>
        <div className="mt-2">
          <PiecesJointesModule value={form.pieces_jointes} onChange={v => handle('pieces_jointes', v)} />
        </div>
      </CollapsibleSection>

      {/* Section 8 — Signatures */}
      <CollapsibleSection icon={PenTool} iconColor="text-purple-600" title="Signatures électroniques" defaultOpen={false}>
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

      {/* Section 9 — Statut formulaire */}
      <CollapsibleSection title="Statut du formulaire" defaultOpen={false} icon={FileText} iconColor="text-gray-600">
        <div className="mt-2">
          <StatutFormulaireModule value={form.statut_formulaire} onChange={v => handle('statut_formulaire', v)} />
        </div>
      </CollapsibleSection>

      {/* Actions */}
        {/* Lier un document — optionnel, filtré par même projet */}
        <LinkedDocumentPicker
          projetId={form.projet_id || projetIdFixed || ''}
          linkedOdcpId={linkedOdcpId}
          setLinkedOdcpId={setLinkedOdcpId}
          linkedLivrableId={linkedLivrableId}
          setLinkedLivrableId={setLinkedLivrableId}
          allODCPs={allODCPs || []}
          allLivrables={[]}
          hideBt
        />
      <div className="flex gap-2 justify-end pt-2 border-t border-border flex-wrap">
        <button type="button" onClick={handlePDF}
          className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
          Exporter PDF
        </button>
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
          {t('common.cancel')}
        </button>
        {!isLocked ? (
          <button type="submit" disabled={saving}
            className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium disabled:opacity-40 disabled:cursor-not-allowed">
            {saving ? 'Enregistrement…' : t('common.save')}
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