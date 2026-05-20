import { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import {
  CheckCircle2, XCircle, Clock, AlertTriangle, ChevronDown,
  ChevronUp, Send, Filter, RefreshCw, FileText, Wrench,
  Package, CalendarCheck, DollarSign
} from 'lucide-react';
import StatutBadge from '../components/StatutBadge';
import { notify } from '../lib/useNotifications';
import { logHistorique } from '../lib/historique';
import ApprobationDetailModal from '../components/approbations/ApprobationDetailModal';

const STATUT_CONFIG = {
  brouillon:           { label: 'Brouillon',           color: 'bg-gray-100 text-gray-600',   icon: Clock },
  soumis:              { label: 'En attente chef',      color: 'bg-blue-100 text-blue-700',   icon: Clock },
  approuve_chef:       { label: 'En attente directeur', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  approuve_directeur:  { label: 'Approuvé',             color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  refuse_chef:         { label: 'Refusé (chef)',        color: 'bg-red-100 text-red-700',     icon: XCircle },
  refuse_directeur:    { label: 'Refusé (directeur)',   color: 'bg-red-100 text-red-700',     icon: XCircle },
};

const DOC_ICONS = {
  ODCP: FileText,
  BonTravail: Wrench,
  Livrable: Package,
  Reunion: CalendarCheck,
};

const PRIORITE_CONFIG = {
  normale:  { label: 'Normale',  color: 'bg-gray-100 text-gray-600' },
  urgente:  { label: 'Urgente',  color: 'bg-orange-100 text-orange-700' },
  critique: { label: 'Critique', color: 'bg-red-100 text-red-700' },
};

export default function Approbations() {
  const { t, user } = useOutletContext();
  const [items, setItems] = useState([]);
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatut, setFilterStatut] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterProjet, setFilterProjet] = useState('');
  const [selected, setSelected] = useState(null);

  const load = async () => {
    setLoading(true);
    const [wf, ps] = await Promise.all([
      base44.entities.ApprobationWorkflow.list('-soumis_date'),
      base44.entities.Projet.list('-created_date'),
    ]);
    setItems(wf);
    setProjets(ps);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = items.filter(i => {
    if (filterStatut && i.statut !== filterStatut) return false;
    if (filterType && i.document_type !== filterType) return false;
    if (filterProjet && i.projet_id !== filterProjet) return false;
    return true;
  });

  // KPIs
  const kpis = {
    attente: items.filter(i => i.statut === 'soumis' || i.statut === 'approuve_chef').length,
    approuves: items.filter(i => i.statut === 'approuve_directeur').length,
    refuses: items.filter(i => i.statut === 'refuse_chef' || i.statut === 'refuse_directeur').length,
    total: items.length,
  };

  const handleDecision = async (item, decision, niveau, commentaire = '') => {
    const now = new Date().toISOString();
    let update = {};

    if (niveau === 'chef') {
      if (decision === 'approuver') {
        update = { statut: 'approuve_chef', chef_decision_date: now, chef_commentaire: commentaire, chef_chantier: user?.full_name || user?.email };
      } else if (decision === 'refuser') {
        update = { statut: 'refuse_chef', chef_decision_date: now, chef_commentaire: commentaire, chef_chantier: user?.full_name || user?.email };
      }
    } else if (niveau === 'directeur') {
      if (decision === 'approuver') {
        update = { statut: 'approuve_directeur', directeur_decision_date: now, directeur_commentaire: commentaire, directeur: user?.full_name || user?.email };
      } else if (decision === 'refuser') {
        update = { statut: 'refuse_directeur', directeur_decision_date: now, directeur_commentaire: commentaire, directeur: user?.full_name || user?.email };
      }
    }

    await base44.entities.ApprobationWorkflow.update(item.id, update);
    logHistorique({
      document_type: item.document_type,
      document_id: item.document_id,
      document_titre: item.document_titre,
      document_numero: item.document_numero,
      action: decision === 'approuver' ? 'approbation' : 'refus',
      ancien_statut: item.statut,
      nouveau_statut: update.statut,
      projet_id: item.projet_id,
      projet_nom: item.projet_nom,
      effectue_par: user?.full_name || user?.email,
      details: commentaire || undefined,
    });
    notify(decision === 'approuver' ? 'Document approuvé ✓' : 'Document refusé', decision === 'approuver' ? 'success' : 'warning');
    setSelected(null);
    load();
  };

  const handleSoumettre = async (item) => {
    await base44.entities.ApprobationWorkflow.update(item.id, {
      statut: 'soumis',
      soumis_par: user?.full_name || user?.email,
      soumis_date: new Date().toISOString(),
    });
    logHistorique({
      document_type: item.document_type,
      document_id: item.document_id,
      document_titre: item.document_titre,
      document_numero: item.document_numero,
      action: 'statut_change',
      ancien_statut: item.statut,
      nouveau_statut: 'soumis',
      projet_id: item.projet_id,
      projet_nom: item.projet_nom,
      effectue_par: user?.full_name || user?.email,
    });
    notify('Document soumis pour approbation.', 'success');
    load();
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Workflow d'Approbation</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Suivi multi-niveaux des documents</p>
        </div>
        <button onClick={load} className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground" title="Rafraîchir">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'En attente', value: kpis.attente, color: 'text-blue-600', bg: 'bg-blue-50', icon: Clock },
          { label: 'Approuvés', value: kpis.approuves, color: 'text-green-600', bg: 'bg-green-50', icon: CheckCircle2 },
          { label: 'Refusés', value: kpis.refuses, color: 'text-red-600', bg: 'bg-red-50', icon: XCircle },
          { label: 'Total', value: kpis.total, color: 'text-foreground', bg: 'bg-muted', icon: FileText },
        ].map(({ label, value, color, bg, icon: Icon }) => (
          <div key={label} className="bg-card rounded-xl border border-border p-4">
            <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center mb-2`}>
              <Icon className={`w-4 h-4 ${color}`} />
            </div>
            <div className={`text-2xl font-bold ${color}`}>{value}</div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select value={filterStatut} onChange={e => setFilterStatut(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les types</option>
          {['ODCP', 'BonTravail', 'Livrable', 'Reunion'].map(type => <option key={type} value={type}>{type}</option>)}
        </select>
        <select value={filterProjet} onChange={e => setFilterProjet(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
          <option value="">Tous les projets</option>
          {projets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-card rounded-xl border border-border animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card rounded-xl border border-dashed border-border p-12 text-center">
          <CheckCircle2 className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">Aucun document dans le workflow</p>
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">Document</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden md:table-cell">Projet</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden lg:table-cell">Soumis le</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide">Statut</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground text-xs uppercase tracking-wide hidden lg:table-cell">Montant</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(item => {
                const sc = STATUT_CONFIG[item.statut] || STATUT_CONFIG.brouillon;
                const DocIcon = DOC_ICONS[item.document_type] || FileText;
                const pc = PRIORITE_CONFIG[item.priorite] || PRIORITE_CONFIG.normale;
                return (
                  <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <DocIcon className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <div className="font-medium text-foreground leading-tight">{item.document_titre || item.document_id}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-xs text-muted-foreground">{item.document_type}</span>
                            {item.document_numero && <span className="text-xs text-muted-foreground">· {item.document_numero}</span>}
                            <span className={`text-xs px-1.5 py-0.5 rounded-full ${pc.color}`}>{pc.label}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-sm text-muted-foreground">{item.projet_nom || item.projet_id}</span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className="text-xs text-muted-foreground">
                        {item.soumis_date ? new Date(item.soumis_date).toLocaleDateString('fr-CA') : '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${sc.color}`}>
                        <sc.icon className="w-3 h-3" />
                        {sc.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      {item.montant > 0 ? (
                        <span className="text-sm font-medium text-foreground">
                          {item.montant.toLocaleString('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 })}
                        </span>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {item.statut === 'brouillon' && (
                          <button onClick={() => handleSoumettre(item)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 transition-colors">
                            <Send className="w-3 h-3" /> Soumettre
                          </button>
                        )}
                        <button onClick={() => setSelected(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-border text-xs hover:bg-muted transition-colors">
                          Détails
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <ApprobationDetailModal
          item={selected}
          user={user}
          onClose={() => setSelected(null)}
          onDecision={handleDecision}
          onRefresh={load}
        />
      )}
    </div>
  );
}