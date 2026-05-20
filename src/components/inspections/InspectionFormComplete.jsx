import { useState, useEffect, useRef } from 'react';
import { stripHtmlTags } from '../../lib/htmlUtils';
import { base44 } from '@/api/base44Client';
import { sanitizeForm } from '../../lib/sanitizeForm';
import { useApp } from '@/lib/AppContext';
import CollapsibleSection from '../shared/CollapsibleSection';
import RevisionField from '../shared/RevisionField';
import MetierSelect from '../common/MetierSelect';
import MultiLinkInput from '../common/MultiLinkInput';
import PiecesJointesModule from '../shared/PiecesJointesModule';
import StatutFormulaireModule from '../shared/StatutFormulaireModule';
import SignatureBlock from '../signature/SignatureBlock';
import LieuDropdown from '../common/LieuDropdown';
import ProjectSelect from '../common/ProjectSelect';
import TiptapEditor from '../shared/TiptapEditor';
import {
  ClipboardCheck, FileText, PenTool, Paperclip, Info, Calendar,
  Users, Plus, MessageSquare, Camera, ChevronDown, ChevronRight, Lock,
  Eye, EyeOff, AlertTriangle
} from 'lucide-react';
import UserSelector from '../shared/UserSelector';
import { initSections, calcStats, calcSectionStats } from './InspectionSections';
import { notify } from '../../lib/useNotifications';
import InspectionInfosAdmin from './InspectionInfosAdmin';
import DbLocaleDropdown from '../shared/DbLocaleDropdown';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

const STATUTS_INSPECTION = [
  { value: 'initie', label: 'Initié' },
  { value: 'ferme', label: 'Fermé' },
];
// ── Compteur stats visuel ──
function StatsBar({ total, conforme, deficient, so, small = false }) {
  const cells = [
    { label: 'Articles inspectés', value: total, color: 'bg-gray-100 text-gray-700 border-gray-300' },
    { label: 'Conforme', value: conforme, color: 'bg-green-100 text-green-700 border-green-300' },
    { label: 'Non-Conforme', value: deficient, color: 'bg-red-100 text-red-700 border-red-300' },
    { label: 'S.O.', value: so, color: 'bg-slate-100 text-slate-600 border-slate-300' },
  ];
  if (small) {
    return (
      <div className="flex gap-2 flex-wrap">
        {cells.slice(1).map(c => (
          <span key={c.label} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${c.color}`}>
            <span className="font-bold">{c.value}</span> {c.label}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-5 gap-1.5 my-3">
      {cells.map(c => (
        <div key={c.label} className={`flex flex-col items-center justify-center p-2 rounded-lg border text-center ${c.color}`}>
          <span className="text-xl font-bold leading-none">{c.value}</span>
          <span className="text-[10px] mt-0.5 leading-tight">{c.label}</span>
        </div>
      ))}
    </div>
  );
}

// ── Boutons réponse d'un article ──
function ReponseButtons({ reponse, onChange }) {
  const opts = [
    { val: 'conforme',      label: 'Conforme',      cls: 'bg-green-100 text-green-700 border-green-300 hover:bg-green-200' },
    { val: 'non_conforme',  label: 'Non-Conforme',  cls: 'bg-red-100 text-red-700 border-red-300 hover:bg-red-200' },
    { val: 'so',            label: 'S.O.',          cls: 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200' },
  ];
  return (
    <div className="flex gap-1.5">
      {opts.map(o => (
        <button
          key={o.val}
          type="button"
          onClick={() => onChange(reponse === o.val ? '' : o.val)}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-all ${
            reponse === o.val
              ? o.cls + ' font-bold ring-2 ring-offset-1 ' + (o.val === 'conforme' ? 'ring-green-400' : o.val === 'non_conforme' ? 'ring-red-400' : 'ring-slate-400')
              : 'border-border text-muted-foreground hover:bg-muted'
          }`}>
          {reponse === o.val ? '☑' : '☐'} {o.label}
        </button>
      ))}
    </div>
  );
}

// ── Article individuel ──
function ArticleRow({ article, onUpdate, currentUserName }) {
  const [showComment, setShowComment] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const handleReponse = (val) => {
    const now = new Date().toISOString();
    const log = {
      type: 'reponse',
      reponse: val,
      par: currentUserName,
      date: now,
    };
    onUpdate({
      ...article,
      reponse: val,
      reponse_at: now,
      reponse_by: currentUserName,
      activite_log: [...(article.activite_log || []), log],
    });
  };

  const handleAddComment = () => {
    if (!newComment.trim()) return;
    const now = new Date().toISOString();
    const comment = { texte: newComment.trim(), par: currentUserName, date: now };
    const log = { type: 'commentaire', par: currentUserName, date: now };
    onUpdate({
      ...article,
      commentaires: [...(article.commentaires || []), comment],
      activite_log: [...(article.activite_log || []), log],
    });
    setNewComment('');
    setShowComment(false);
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    const now = new Date().toISOString();
    const newPhotos = [];
    for (const f of files) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: f });
      newPhotos.push({ url: file_url, filename: f.name, uploaded_by: currentUserName, uploaded_at: now });
    }
    const log = { type: 'photo', count: newPhotos.length, par: currentUserName, date: now };
    onUpdate({
      ...article,
      photos: [...(article.photos || []), ...newPhotos],
      activite_log: [...(article.activite_log || []), log],
    });
    setUploading(false);
  };

  const actCount = (article.activite_log || []).length;
  const photoCount = (article.photos || []).length;
  const commentCount = (article.commentaires || []).length;

  const repColor = article.reponse === 'conforme'
  ? 'border-l-green-400 bg-green-50/30'
  : article.reponse === 'non_conforme'
  ? 'border-l-red-400 bg-red-50/30'
  : article.reponse === 'so'
  ? 'border-l-slate-400'
  : '';
  
  return (
    <div className={`rounded-lg border border-border border-l-4 ${repColor || 'border-l-transparent'} p-3 mb-2 bg-card`}>
      {/* Titre */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-sm font-medium text-foreground">
          <span className="text-xs text-muted-foreground font-bold mr-1">{article.numero}</span>
          {article.titre}
        </span>
      </div>

      {/* Activité résumé */}
      {actCount > 0 && (
        <p className="text-[10px] text-muted-foreground italic mb-2">
          Activité : {actCount} action(s)
          {photoCount > 0 && `, ${photoCount} photo(s)`}
          {commentCount > 0 && `, ${commentCount} commentaire(s)`}
        </p>
      )}

      {/* Boutons réponse */}
      <ReponseButtons reponse={article.reponse} onChange={handleReponse} />

      {/* Log d'activité */}
      {(article.activite_log || []).length > 0 && (
        <div className="mt-2 space-y-1">
          {article.activite_log.map((log, i) => (
            <div key={i} className="text-[10px] text-muted-foreground italic">
              {log.type === 'reponse' && `${log.par} a répondu "${log.reponse}" le ${new Date(log.date).toLocaleDateString('fr-CA')} à ${new Date(log.date).toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`}
              {log.type === 'commentaire' && `${log.par} a laissé un commentaire le ${new Date(log.date).toLocaleDateString('fr-CA')}`}
              {log.type === 'photo' && `${log.par} a ajouté ${log.count} photo(s) le ${new Date(log.date).toLocaleDateString('fr-CA')}`}
            </div>
          ))}
        </div>
      )}

      {/* Commentaires */}
      {(article.commentaires || []).length > 0 && (
        <div className="mt-2 space-y-1">
          {article.commentaires.map((c, i) => (
            <div key={i} className="text-xs text-foreground bg-muted/40 rounded px-2 py-1">
              <span className="text-[10px] text-muted-foreground">{c.par} · {new Date(c.date).toLocaleDateString('fr-CA')}</span>
              <p className="mt-0.5">{c.texte}</p>
            </div>
          ))}
        </div>
      )}

      {/* Photos miniatures */}
      {(article.photos || []).length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {article.photos.map((p, i) => (
            <a key={i} href={p.url} target="_blank" rel="noopener noreferrer">
              <img src={p.url} alt={p.filename} className="w-16 h-16 object-cover rounded border border-border" />
            </a>
          ))}
        </div>
      )}

      {/* Action corrective / notes WYSIWYG */}
      <div className={`mt-2 rounded-lg ${article.action_corrective && article.action_corrective.replace(/<[^>]*>/g,'').trim() ? 'border border-amber-300 bg-amber-50/40 p-2' : ''}`}>
        {article.action_corrective && article.action_corrective.replace(/<[^>]*>/g,'').trim() && (
          <div className="flex items-center gap-1.5 mb-1">
            <AlertTriangle className="w-3 h-3 text-amber-500 flex-shrink-0" />
            <span className="text-[10px] font-semibold text-amber-700 uppercase tracking-wide">Action corrective</span>
          </div>
        )}
        <TiptapEditor
          value={article.action_corrective || ''}
          onChange={v => onUpdate({ ...article, action_corrective: v })}
          placeholder="Action corrective ou notes..."
          rows={2}
        />
      </div>

      {/* Actions */}
      <div className="flex gap-2 mt-2 pt-2 border-t border-border/50">
        <button type="button" onClick={() => setShowComment(v => !v)}
          className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors">
          <MessageSquare className="w-3 h-3" /> Commentaire
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
          className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors">
          <Camera className="w-3 h-3" /> {uploading ? 'Envoi…' : 'Photo'}
        </button>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoUpload} />
      </div>

      {showComment && (
        <div className="mt-2 flex gap-2">
          <input value={newComment} onChange={e => setNewComment(e.target.value)}
            placeholder="Saisir un commentaire…" className={`${inputCls} flex-1 text-xs py-1.5`}
            onKeyDown={e => e.key === 'Enter' && handleAddComment()} />
          <button type="button" onClick={handleAddComment}
            className="px-2 py-1.5 text-xs bg-primary text-primary-foreground rounded-lg hover:bg-primary/90">
            OK
          </button>
        </div>
      )}
    </div>
  );
}

// ── Section d'inspection ──
function InspectionSection({ section, onUpdate, onTogglePdf, currentUserName }) {
  // Ouvert si la section a au moins un article répondu — fermé sinon (formulaire compact)
  const hasAnswers = (section.articles || []).some(a => a.reponse);
  const [open, setOpen] = useState(hasAnswers);
  const stats = calcSectionStats(section);

  const updateArticle = (i, updated) => {
    const articles = [...section.articles];
    articles[i] = updated;
    onUpdate({ ...section, articles });
  };

  const setAllReponse = (value) => {
    const now = new Date().toISOString();
    const updatedArticles = (section.articles || []).map(a => {
      // Si déjà sur cette valeur, on ne touche pas
      if (a.reponse === value) return a;
      const log = {
        type: 'reponse',
        reponse: value,
        par: currentUserName,
        date: now,
      };
      return {
        ...a,
        reponse: value,
        reponse_at: now,
        reponse_by: currentUserName,
        activite_log: [...(a.activite_log || []), log],
      };
    });
    onUpdate({ ...section, articles: updatedArticles });
  };

  return (
    <div className="border border-border rounded-xl overflow-hidden mb-3">
      <div className="w-full flex items-center justify-between px-4 py-3 bg-muted/30">
        {/* Bouton ouverture / titre / stats */}
        <button
          type="button"
          onClick={() => setOpen(v => !v)}
          className="flex items-center gap-2 text-left flex-1 hover:bg-muted/50 transition-colors -mx-2 px-2 py-1 rounded-lg"
        >
          {open
            ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
            : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          <span className="font-semibold text-sm text-foreground">{section.nom}</span>
          <span className="ml-3">
            <StatsBar {...stats} total={section.articles.length} small />
          </span>
        </button>

        {/* Actions de masse */}
        <div className="flex items-center gap-1 ml-4">
          <button
            type="button"
            onClick={() => setAllReponse('conforme')}
            className="px-2.5 py-1 text-[11px] rounded-full border border-green-300 text-green-700 bg-green-50/60 hover:bg-green-100 transition-colors"
          >
            Tout conforme
          </button>
          <button
            type="button"
            onClick={() => setAllReponse('so')}
            className="px-2.5 py-1 text-[11px] rounded-full border border-slate-300 text-slate-700 bg-slate-50/60 hover:bg-slate-100 transition-colors"
          >
            Tout S.O.
          </button>
          <button type="button"
            onClick={() => onTogglePdf && onTogglePdf(!section.inclure_dans_pdf)}
            title={section.inclure_dans_pdf !== false ? 'Inclus dans le PDF — cliquer pour exclure' : 'Exclu du PDF — cliquer pour inclure'}
            className={`flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-full border transition-colors ${section.inclure_dans_pdf !== false ? 'border-blue-300 text-blue-700 bg-blue-50/60 hover:bg-blue-100' : 'border-gray-300 text-gray-400 bg-gray-50 hover:bg-gray-100'}`}>
            {section.inclure_dans_pdf !== false
              ? <><Eye className="w-3 h-3" /> PDF</>
              : <><EyeOff className="w-3 h-3" /> PDF</>}
          </button>
        </div>
      </div>

      {open && (
        <div className="p-3">
          {section.articles.map((a, i) => (
            <ArticleRow
              key={a.id || i}
              article={a}
              onUpdate={updated => updateArticle(i, updated)}
              currentUserName={currentUserName}
            />
          ))}
        </div>
      )}
    </div>
  );
}
// ── Formulaire principal complet ──
export default function InspectionFormComplete({ item, projets, projetIdFixed, onSave, onCancel }) {
  const { currentUser } = useApp();
  const [saving, setSaving] = useState(false);
  const [signaturesSecurisees, setSignaturesSecurisees] = useState(item?.signatures_securisees || []);
  // FIX: re-sync signatures quand item change — merger pour préserver entreprise/adresse saisis
  useEffect(() => {
    if (item?.signatures_securisees && item.signatures_securisees.length > 0) {
      // Préserver les champs locaux non-vides si item ne les a pas (ex: saisie en cours)
      setSignaturesSecurisees(prev => {
        if (!prev || prev.length === 0) return item.signatures_securisees;
        return item.signatures_securisees.map((dbSig, idx) => {
          const localSig = prev[idx];
          if (!localSig) return dbSig;
          // Garder la valeur locale si la DB n'a pas le champ
          return {
            ...dbSig,
            entreprise: dbSig.entreprise || localSig.entreprise || '',
            adresse:    dbSig.adresse    || localSig.adresse    || '',
            email:      dbSig.email      || localSig.email      || '',
          };
        });
      });
    }
  }, [item?.id]);
  const [typesInspection, setTypesInspection] = useState([]);
  const [entrepreneurs, setEntrepreneurs] = useState([]);
  const [users, setUsers] = useState([]);


  const currentUserName = currentUser?.full_name || currentUser?.email || 'Utilisateur';

  const [form, setForm] = useState({
    projet_id: item?.projet_id ?? projetIdFixed ?? '',
    titre: item?.titre ?? '',
    inspecteurs: Array.isArray(item?.inspecteurs) ? item.inspecteurs : (item?.inspecteur ? [item.inspecteur] : []),
    revision: item?.revision || item?.numero || '',
    type_inspection: item?.type_inspection ?? '',
    type_inspection_id: item?.type_inspection_id ?? '',
    statut: item?.statut ?? 'initie',
    closed_by_name: item?.closed_by_name ?? '',
    closed_at: item?.closed_at ?? '',
    date_inspection: item?.date_inspection ?? new Date().toISOString().slice(0, 10),
    date_prevue: item?.date_prevue ?? '',
    date_echeance: item?.date_echeance ?? '',
    lieu: item?.lieu ?? '',
    lieu_id: item?.lieu_id ?? '',
    metier_id: item?.metier_id ?? '',
    metier_nom: item?.metier_nom ?? '',
    section_devis_id: item?.section_devis_id ?? '',
    section_devis_nom: item?.section_devis_nom ?? '',
    inspecteur: item?.inspecteur ?? '',
    point_contact: item?.point_contact ?? '',
      plan_lie:     item?.plan_lie     ?? '',
    entrepreneur_id: item?.entrepreneur_id ?? '',
    entrepreneur_nom: item?.entrepreneur_nom ?? '',
    personnes_assignees: item?.personnes_assignees ?? [],
    cree_par: item?.cree_par ?? '',
    cree_par_name: item?.cree_par_name ?? '',
    description: item?.description ?? '',
    plans_lies: item?.plans_lies ?? [],
    pieces_jointes: item?.pieces_jointes ?? [],
    sections: initSections(item?.sections),
    actions_requises: item?.actions_requises ?? '',
    notes: item?.notes ?? '',
    conclusion_inspection: item?.conclusion_inspection ?? '', 
    statut_formulaire: item?.statut_formulaire ?? 'brouillon',
    infos_admin: item?.infos_admin ?? {},
  });

  // Auto-remplir créé par
  useEffect(() => {
    if (currentUser && !form.cree_par) {
      setForm(f => ({
        ...f,
        cree_par: currentUser.email,
        cree_par_name: currentUser.full_name || currentUser.email,
        inspecteurs: f.inspecteurs?.length ? f.inspecteurs : [currentUser.email],
      }));
    }
  }, [currentUser]);

  // FIX: useEffect pour re-sync form.revision quand item est rechargé depuis DB
  useEffect(() => {
    if (item?.revision || item?.numero) {
      setForm(f => ({
        ...f,
        revision:          item.revision          || item.numero || f.revision,
        section_devis_nom: item.section_devis_nom || f.section_devis_nom,
        point_contact:     item.point_contact     || f.point_contact,
      }));
    }
  }, [item?.id, item?.revision]);

  // Auto-numérotation révision INS-XXX + titre auto depuis projet
  useEffect(() => {
    if (!item?.id) {
      base44.entities.Inspection.list('-created_date', 200).then(existing => {
        const nums = existing.map(r => {
          const m = (r.revision || r.numero || '').match(/INS-(\d+)/);
          return m ? parseInt(m[1]) : 0;
        }).filter(n => !isNaN(n) && n > 0);
        const next = (Math.max(0, ...(nums.length ? nums : [0])) + 1).toString().padStart(4, '0');
        const n = `INS-${next}`;
        setForm(f => ({ ...f, revision: f.revision || n, numero: f.numero || n }));
      });
    }
  }, []);

  // Charger types, entrepreneurs, users
  useEffect(() => {
    Promise.all([
      base44.entities.TypeInspection.list('nom', 100).catch(() => []),
      base44.entities.EntrepreneurResponsable.list('nom', 100).catch(() => []),
      base44.entities.AzureUser.list().catch(() => []),
    ]).then(([types, entrs, us]) => {
      setTypesInspection(types.filter(t => t.actif !== false));
      setEntrepreneurs(entrs.filter(e => e.actif !== false));
      setUsers(us);
    });
  }, []);

  const h = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Calcul stats
  const stats = calcStats(form.sections);

  const updateSection = (i, updated) => {
    const secs = [...form.sections];
    secs[i] = updated;
    setForm(f => ({ ...f, sections: secs }));
  };
   const setAllSectionsReponse = (value) => {
   const now = new Date().toISOString();
   const updatedSections = (form.sections || []).map(section => ({
    ...section,
    articles: (section.articles || []).map(a => {
      if (a.reponse === value) return a;
      const log = {
        type: 'reponse',
        reponse: value,
        par: currentUserName,
        date: now,
      };
      return {
        ...a,
        reponse: value,
        reponse_at: now,
        reponse_by: currentUserName,
        activite_log: [...(a.activite_log || []), log],
      };
    }),
  }));
  setForm(f => ({ ...f, sections: updatedSections }));
  }; 
  const togglePersonne = (user) => {
    const already = form.personnes_assignees.find(p => p.user_id === user.id);
    if (already) {
      h('personnes_assignees', form.personnes_assignees.filter(p => p.user_id !== user.id));
    } else {
      h('personnes_assignees', [...form.personnes_assignees, { user_id: user.id, user_name: user.full_name || user.email }]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Validation: commentaire ou action corrective obligatoire si NON_CONFORME
    const nonConformesSansCommentaire = (form.sections || []).flatMap(s => s.articles || [])
      .filter(a => a.reponse === 'non_conforme' && !a.action_corrective && !(a.commentaires || []).length);
    if (nonConformesSansCommentaire.length > 0) {
      notify(`${nonConformesSansCommentaire.length} article(s) Non-Conforme sans action corrective ou commentaire.`, 'warning');
      // Avertissement seulement — ne bloque pas la sauvegarde
    }
    setSaving(true);
    const hasSignature = signaturesSecurisees.some(s => s.signed_at);
    const isClosed = form.statut === 'ferme';
    // Normaliser inspecteur: string pour compatibilité PDF/DB, array pour le form
    const inspecteurString = Array.isArray(form.inspecteurs) && form.inspecteurs.length > 0
      ? form.inspecteurs.map(u => u.full_name || u.email || u.name || u).join(', ')
      : (typeof form.inspecteur === 'string' ? form.inspecteur : '');
    // Titre document: ne pas utiliser le nom du projet — utiliser type_inspection comme titre si titre vide
    const titreDoc = form.titre && form.titre !== (form.projet_nom || '')
      ? form.titre
      : (form.type_inspection ? `Inspection — ${form.type_inspection}` : "Rapport d'inspection");
    const dataToSave = {
      ...form,
      titre: titreDoc,
      inspecteur: inspecteurString,
      inspecteurs: form.inspecteurs,
      total_articles: stats.total,
      total_conforme: stats.conforme,
      total_deficient: stats.deficient,
      total_so: stats.so,
      total_neutre: 0,
      // Garantir que chaque signature conserve tous ses champs (entreprise, adresse, email)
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
      is_locked: hasSignature,
      locked_at: hasSignature ? new Date().toISOString() : '',
      locked_by: form.cree_par_name || form.cree_par,
      closed_by_name: isClosed ? (form.closed_by_name || currentUserName) : form.closed_by_name,
      closed_at: isClosed && !form.closed_at ? new Date().toISOString() : form.closed_at,
    };
    await onSave(sanitizeForm(dataToSave));
    setSaving(false);
  };

  const isLocked = item?.is_locked === true;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">

     {/* STATISTIQUES GLOBALES */}
  <div className="bg-card rounded-xl border border-border p-4">
  <p className="text-xs font-semibold text-muted-foreground mb-1 uppercase tracking-wide">
    Résumé de l'inspection
  </p>

  <StatsBar {...stats} />
          </div>
      {/* [1] INFORMATIONS GÉNÉRALES */}
      <CollapsibleSection title="Informations générales" defaultOpen={true} icon={ClipboardCheck} iconColor="text-indigo-600">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">

          {!projetIdFixed && (
            <div className="md:col-span-2">
              <label className={labelCls}>Projet *</label>
              <ProjectSelect value={form.projet_id}
                onChange={(id, nom, numero) => setForm(f => ({ ...f, projet_id: id, projet_nom: nom, numero_projet: numero, titre: nom || f.titre }))} />
            </div>
          )}

          <div>
            <RevisionField
              value={form.revision}
              prefix="INS"
              onChange={v => setForm(f => ({ ...f, revision: v }))}
            />
          </div>

          <div>
            <label className={labelCls}>Type d'inspection</label>
            <select value={form.type_inspection} onChange={e => h('type_inspection', e.target.value)} className={inputCls}>
              <option value="">— Sélectionner —</option>
              {typesInspection.length > 0
                ? typesInspection.map(t => <option key={t.id} value={t.nom}>{t.nom}</option>)
                : ['Sécurité', 'Qualité', 'Environnement', 'Général', 'Conformité', 'Pré-travaux', 'Santé et sécurité'].map(t =>
                    <option key={t} value={t}>{t}</option>)
              }
            </select>
          </div>
                  <div>
       <label className={labelCls}>Statut</label>
      <select
             value={form.statut}
             onChange={e => h('statut', e.target.value)}
             className={inputCls}
          >
        {STATUTS_INSPECTION.map(s => (
         <option key={s.value} value={s.value}>{s.label}</option>
          ))}
          </select>
         {form.statut === 'ferme' && (
         <p className="text-xs text-muted-foreground mt-1">
          Fermé par {form.closed_by_name || currentUserName}
         {form.closed_at ? ` le ${new Date(form.closed_at).toLocaleDateString('fr-CA')}` : ''}
           </p>
           )}
            </div> 
          <div>
            <label className={labelCls}>Lieu</label>
            <LieuDropdown value={form.lieu} onChange={v => h('lieu', v)}
              projet_id={form.projet_id || projetIdFixed} placeholder="Sélectionner ou ajouter un lieu…" />
          </div>

        <div>
           <label className={labelCls}>Métier</label>
          <MetierSelect
           value={form.metier_id}
           onChange={(id, nom) => {
             h('metier_id', id);
             h('metier_nom', nom);
          }}
         />
        </div>
          <div>
            <label className={labelCls}>Section du devis</label>
            <div onMouseDown={e => e.preventDefault()}>
            <DbLocaleDropdown
              type="SectionDevis"
              value={form.section_devis_nom || ''}
              onChange={v => h('section_devis_nom', v)}
              projet_id={form.projet_id}
              placeholder="Sélectionner ou ajouter une section de devis…"
            />
            </div>
          </div>
              <div className="md:col-span-2">
             <label className={labelCls}>Plans liés</label>
            <MultiLinkInput
            value={form.plans_lies || []}
            onChange={v => h('plans_lies', v)}
             />
           </div>
          
          <div>
            <label className={labelCls}>Créé par</label>
            <div className="relative">
              <input value={form.cree_par_name || form.cree_par} readOnly
                className={`${inputCls} bg-muted cursor-not-allowed text-muted-foreground pr-8`} />
              <Lock className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>
                      <div className="md:col-span-2">
           <label className={labelCls}>Description des travaux</label>
            <TiptapEditor
                 value={form.description}
                 onChange={v => h('description', v)}
                 rows={3}
                placeholder="Décrire les travaux ou activités inspectés…"
             />
           </div>        
        </div>
      </CollapsibleSection>

      {/* [1b] INFORMATIONS ADMINISTRATIVES */}
      <InspectionInfosAdmin
        value={form.infos_admin}
        onChange={v => h('infos_admin', v)}
      />

      {/* [2] DÉTAILS DE L'INSPECTION */}
      <CollapsibleSection title="Détails de l'inspection" defaultOpen={true} icon={Info} iconColor="text-teal-600">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">

          <div>
            <label className={labelCls}>Date d'inspection</label>
            <input type="date" value={form.date_inspection} onChange={e => h('date_inspection', e.target.value)} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Date d'échéance</label>
            <input type="date" value={form.date_echeance} onChange={e => h('date_echeance', e.target.value)} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Date prévue</label>
            <input type="date" value={form.date_prevue} onChange={e => h('date_prevue', e.target.value)} className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Point de contact</label>
            <div onMouseDown={e => e.preventDefault()}>
            <DbLocaleDropdown
              type="PointContact"
              value={form.point_contact || ''}
              onChange={v => h('point_contact', v)}
              projet_id={form.projet_id}
              placeholder="Sélectionner ou ajouter un point de contact…"
            />
            </div>
          </div>

          <div>
            <label className={labelCls}>Entrepreneur responsable</label>
            <select value={form.entrepreneur_id} onChange={e => {
              const ent = entrepreneurs.find(x => x.id === e.target.value);
              h('entrepreneur_id', e.target.value);
              h('entrepreneur_nom', ent?.nom || '');
            }} className={inputCls}>
              <option value="">— Sélectionner —</option>
              {entrepreneurs.map(ent => <option key={ent.id} value={ent.id}>{ent.nom}</option>)}
            </select>
          </div>

          <div className="md:col-span-2">
            <UserSelector
              value={Array.isArray(form.inspecteurs) ? form.inspecteurs : (form.inspecteur ? [form.inspecteur] : [])}
              onChange={v => h('inspecteurs', v)}
              label="Inspecteur(s)"
            />
          </div>

          {/* Personnes assignées */}
          <div className="md:col-span-2">
            <label className={labelCls}>Personne(s) assignée(s)</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {form.personnes_assignees.map(p => (
                <span key={p.user_id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 text-xs font-medium">
                  {p.user_name}
                  <button type="button" onClick={() => h('personnes_assignees', form.personnes_assignees.filter(x => x.user_id !== p.user_id))}
                    className="hover:text-red-600">×</button>
                </span>
              ))}
            </div>
            <select onChange={e => {
              const u = users.find(x => x.id === e.target.value);
              if (u) togglePersonne(u);
              e.target.value = '';
            }} defaultValue="" className={inputCls}>
              <option value="">+ Ajouter une personne…</option>
              {users.filter(u => !form.personnes_assignees.find(p => p.user_id === u.id))
                .map(u => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
            </select>
          </div>
        </div>
      </CollapsibleSection>


      {/* [3] ARTICLES D'INSPECTION */}
  <CollapsibleSection title={`Articles d'inspection (${stats.total} articles)`}
  defaultOpen={true}
  icon={ClipboardCheck}
  iconColor="text-indigo-600"
  >
  <div className="mt-2">
    <div className="flex flex-wrap items-center gap-2 mb-3">
      <button
        type="button"
        onClick={() => setAllSectionsReponse('conforme')}
        className="px-3 py-1.5 text-xs rounded-full border border-green-300 text-green-700 bg-green-50 hover:bg-green-100 transition-colors"
      >
        Tout le formulaire conforme
      </button>
      <button
        type="button"
        onClick={() => setAllSectionsReponse('so')}
        className="px-3 py-1.5 text-xs rounded-full border border-slate-300 text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors"
      >
        Tout le formulaire S.O.
      </button>
    </div>
    
    <div className="mb-3">
      <StatsBar {...stats} small />
    </div>
    
    {form.sections.map((section, i) => (
      <InspectionSection
        key={section.id || i}
        section={section}
        onUpdate={updated => updateSection(i, updated)}
        onTogglePdf={val => {
          const secs = [...form.sections];
          secs[i] = { ...secs[i], inclure_dans_pdf: val };
          setForm(f => ({ ...f, sections: secs }));
        }}
        currentUserName={currentUserName}
      />
    ))}
      </div>
   </CollapsibleSection>
      
    {/* [3b] CONCLUSION / RÉSUMÉ */}
      <CollapsibleSection title="Conclusion de l'inspection" defaultOpen={false} icon={FileText} iconColor="text-emerald-600">
        <div className="mt-2">
          <label className={labelCls}>Résumé général et conclusions</label>
          <TiptapEditor
            value={form.conclusion_inspection}
            onChange={v => h('conclusion_inspection', v)}
            rows={4}
            placeholder="Synthèse générale de l'inspection, conclusions, décisions..."
          />
        </div>
      </CollapsibleSection>
      
    {/* [4] PLANS LIÉS + PIÈCES JOINTES */}
      <CollapsibleSection title="Pièces jointes" defaultOpen={false} icon={Paperclip} iconColor="text-amber-600">
        <div className="mt-2">
          <PiecesJointesModule value={form.pieces_jointes} onChange={v => h('pieces_jointes', v)} />
        </div>
      </CollapsibleSection>

      {/* [5] SIGNATURES */}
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

      {/* [6] STATUT FORMULAIRE */}
      <CollapsibleSection title="Statut du formulaire" defaultOpen={false} icon={FileText} iconColor="text-gray-600">
        <div className="mt-2">
          <StatutFormulaireModule value={form.statut_formulaire} onChange={v => h('statut_formulaire', v)} />
        </div>
      </CollapsibleSection>

      {/* Actions */}
      <div className="flex gap-2 justify-end pt-2 border-t border-border">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
          Annuler
        </button>
        <button type="submit" disabled={saving}
          className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-medium disabled:opacity-50">
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
}