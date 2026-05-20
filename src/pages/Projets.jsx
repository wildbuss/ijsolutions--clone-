import { useState, useEffect, useRef } from 'react';
import { Link, useOutletContext, useLocation, useNavigate } from 'react-router-dom';
import PullToRefresh from '../components/PullToRefresh';
import { base44 } from '@/api/base44Client';
import { Plus, Search, Edit2, Trash2, ArrowRight, Calendar, FileDown, Filter, Settings, Sliders } from 'lucide-react';
import StatutBadge from '../components/StatutBadge';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import { exportProjetPDF, exportProjetsPDF } from '../lib/pdfExport';
import { notify } from '../lib/useNotifications';

const STATUTS = ['actif', 'suspendu', 'terminé', 'archivé'];
const ALL_STATUTS = ['', ...STATUTS];

function ProjetForm({ projet, onSave, onCancel, t }) {
  const [form, setForm] = useState({
    name: projet?.name || '',
    numero: projet?.numero || '',
    client: projet?.client || '',
    adresse: projet?.adresse || '',
    responsable: projet?.responsable || '',
    statut: projet?.statut || 'actif',
    date_debut: projet?.date_debut || '',
    date_fin: projet?.date_fin || '',
    description: projet?.description || '',
  });

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    await onSave(form);
  };

  const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring";
  const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className={labelCls}>{t('projets.name')} *</label>
          <input name="name" value={form.name} onChange={handle} required className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{t('projets.numero')}</label>
          <input name="numero" value={form.numero} onChange={handle} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{t('common.status')}</label>
          <select name="statut" value={form.statut} onChange={handle} className={inputCls}>
            {STATUTS.map(s => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>{t('projets.client')}</label>
          <input name="client" value={form.client} onChange={handle} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{t('projets.responsable')}</label>
          <input name="responsable" value={form.responsable} onChange={handle} className={inputCls} />
        </div>
        <div className="md:col-span-2">
          <label className={labelCls}>{t('projets.adresse')}</label>
          <input name="adresse" value={form.adresse} onChange={handle} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{t('projets.date_debut')}</label>
          <input type="date" name="date_debut" value={form.date_debut} onChange={handle} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{t('projets.date_fin')}</label>
          <input type="date" name="date_fin" value={form.date_fin} onChange={handle} className={inputCls} />
        </div>
        <div className="md:col-span-2">
          <label className={labelCls}>{t('common.description')}</label>
          <textarea name="description" value={form.description} onChange={handle} rows={3} className={inputCls} />
        </div>
      </div>
      <div className="flex gap-2 justify-end pt-2 border-t border-border">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">
          {t('common.cancel')}
        </button>
        <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}

export default function Projets() {
  const { t } = useOutletContext();
  const location = useLocation();
  const navigate = useNavigate();
  const [projets, setProjets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [exporting, setExporting] = useState(false);

  const loadTimeoutRef = useRef(null);

  // Auto-open creation form when ?new=1
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('new') === '1') {
      setModal('create');
      navigate('/projets', { replace: true });
    }
  }, [location.search]);

  const load = async () => {
    try {
      const list = await base44.entities.Projet.list('-created_date', 100);
      setProjets(list || []);
    } catch (err) {
      if (err?.message?.includes('Rate limit')) {
        notify('Trop de requêtes. Veuillez réessayer dans quelques secondes.', 'warning');
      }
    } finally {
      setLoading(false);
    }
  };

  // Debounce load à 1.5s pour éviter les appels répétés
  const debouncedLoad = () => {
    clearTimeout(loadTimeoutRef.current);
    setLoading(true);
    loadTimeoutRef.current = setTimeout(() => load(), 1500);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (form) => {
    const isEdit = !!modal?.id;
    // display_name est requis par l'entité — généré automatiquement
    const data = {
      ...form,
      display_name: [form.numero, form.name].filter(Boolean).join('_') || form.name,
    };
    if (isEdit) {
      await base44.entities.Projet.update(modal.id, data);
      notify('Projet mis à jour avec succès.', 'success');
    } else {
      await base44.entities.Projet.create(data);
      notify('Projet créé avec succès.', 'success');
    }
    setModal(null);
    debouncedLoad();
  };

  const handleDelete = async () => {
    await base44.entities.Projet.delete(confirm.id);
    notify(`Projet "${confirm.name}" supprimé.`, 'warning');
    setConfirm(null);
    debouncedLoad();
  };

  const handleExportList = async () => {
    setExporting(true);
    notify('Génération du PDF en cours…', 'info');
    setTimeout(() => {
      exportProjetsPDF(filtered);
      notify('PDF exporté avec succès !', 'success');
      setExporting(false);
    }, 300);
  };

  const handleExportSingle = (p, e) => {
    e.preventDefault();
    e.stopPropagation();
    notify(`Export PDF du projet "${p.name}"…`, 'info');
    setTimeout(() => {
      exportProjetPDF(p);
      notify('PDF exporté !', 'success');
    }, 200);
  };

  const filtered = projets.filter(p => {
    const matchSearch = !search || p.name?.toLowerCase().includes(search.toLowerCase()) || p.client?.toLowerCase().includes(search.toLowerCase());
    const matchStatut = !filterStatut || p.statut === filterStatut;
    return matchSearch && matchStatut;
  });

  return (
    <>
    <PullToRefresh onRefresh={load}>
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div>
          <h1 className="text-xl font-bold text-foreground">{t('projets.title')}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">{projets.length} projet{projets.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="sm:ml-auto flex flex-wrap gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              placeholder={t('common.search')}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring w-48"
            />
          </div>
          <select
            value={filterStatut}
            onChange={e => setFilterStatut(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Tous les statuts</option>
            {STATUTS.map(s => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
          <button
            onClick={handleExportList}
            disabled={exporting || filtered.length === 0}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm hover:bg-muted transition-colors disabled:opacity-50"
            title="Exporter la liste en PDF"
          >
            <FileDown className="w-4 h-4" />
            <span className="hidden sm:inline">PDF</span>
          </button>
          <Link
            to="/sste/calendrier"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
          >
            <Calendar className="w-4 h-4" /> Calendrier global
          </Link>
          <Link
            to="/settings"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-muted transition-colors"
          >
            <Sliders className="w-4 h-4" /> Paramètres
          </Link>
          <button
            onClick={() => setModal('create')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" /> {t('projets.new')}
          </button>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-card rounded-xl border border-border p-5 animate-pulse h-36" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          message={search ? t('common.noResults') : t('projets.empty')}
          action={!search && (
            <button onClick={() => setModal('create')} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 flex items-center gap-2">
              <Plus className="w-4 h-4" /> {t('projets.new')}
            </button>
          )}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(p => (
            <div key={p.id} className="bg-card rounded-xl border border-border p-5 flex flex-col gap-3 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-foreground truncate">{p.name}</div>
                  {p.numero && <div className="text-xs text-muted-foreground">{p.numero}</div>}
                </div>
                <StatutBadge statut={p.statut || 'actif'} t={t} />
              </div>
              {p.client && <div className="text-sm text-muted-foreground truncate">{p.client}</div>}
              {p.adresse && <div className="text-xs text-muted-foreground truncate">{p.adresse}</div>}
              {(p.date_debut || p.date_fin) && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="w-3 h-3" />
                  {p.date_debut && <span>{p.date_debut}</span>}
                  {p.date_debut && p.date_fin && <span>→</span>}
                  {p.date_fin && <span>{p.date_fin}</span>}
                </div>
              )}
              <div className="flex items-center gap-2 pt-1 border-t border-border mt-auto">
                <Link
                  to={`/projets/${p.id}/detail`}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors font-medium"
                >
                  {t('common.view')} <ArrowRight className="w-3 h-3" />
                </Link>
                <Link
                  to={`/projets/${p.id}/calendrier`}
                  className="p-1.5 rounded-lg hover:bg-orange-100 transition-colors text-orange-600"
                  title="Calendrier du projet"
                  aria-label="Calendrier du projet"
                >
                  <Calendar className="w-4 h-4" />
                </Link>
                <button
                  onClick={(e) => handleExportSingle(p, e)}
                  className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
                  aria-label="Exporter PDF"
                  title="Exporter PDF"
                >
                  <FileDown className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setModal(p)}
                  className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
                  aria-label={t('common.edit')}
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setConfirm(p)}
                  className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-destructive"
                  aria-label={t('common.delete')}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
    </PullToRefresh>

      {/* Create/Edit modal */}
      {modal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-2xl my-auto">
            <div className="px-6 py-4 border-b border-border">
              <h2 className="font-semibold text-foreground">
                {modal?.id ? t('common.edit') : t('projets.new')}
              </h2>
            </div>
            <div className="p-6">
              <ProjetForm projet={modal?.id ? modal : null} onSave={handleSave} onCancel={() => setModal(null)} t={t} />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        title={t('common.confirm_delete')}
        message={confirm?.name}
        onConfirm={handleDelete}
        onCancel={() => setConfirm(null)}
        t={t}
      />
    </>
  );
}