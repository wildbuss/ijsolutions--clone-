import { useState } from 'react';
import { Search, X, Filter, ChevronDown } from 'lucide-react';

export default function FinanceSearchBar({ 
  onSearchChange, 
  onFiltersChange, 
  dossiers = [],
  showDossierFilter = true 
}) {
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    statut: '',
    dateFrom: '',
    dateTo: '',
    dossier: '',
  });

  const handleSearchChange = (value) => {
    setSearch(value);
    onSearchChange(value);
  };

  const handleFilterChange = (key, value) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onFiltersChange(newFilters);
  };

  const hasActiveFilters = Object.values(filters).some(v => v !== '');
  const clearFilters = () => {
    setSearch('');
    setFilters({ statut: '', dateFrom: '', dateTo: '', dossier: '' });
    onSearchChange('');
    onFiltersChange({ statut: '', dateFrom: '', dateTo: '', dossier: '' });
  };

  return (
    <div className="space-y-3">
      {/* Search bar principal */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={e => handleSearchChange(e.target.value)}
          placeholder="Rechercher un projet, dossier, numéro..."
          className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        {search && (
          <button
            onClick={() => handleSearchChange('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-muted rounded-lg text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg border transition-colors ${
            showFilters || hasActiveFilters
              ? 'border-primary bg-primary/5 text-primary'
              : 'border-input text-muted-foreground hover:bg-muted'
          }`}
        >
          <Filter className="w-4 h-4" />
          Filtres
          {hasActiveFilters && (
            <span className="ml-1 px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-medium">
              {Object.values(filters).filter(v => v).length}
            </span>
          )}
          <ChevronDown className={`w-3 h-3 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
        </button>

        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-border text-muted-foreground hover:bg-muted transition-colors"
          >
            <X className="w-3 h-3" />
            Réinitialiser
          </button>
        )}
      </div>

      {/* Paneau filtres */}
      {showFilters && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-card rounded-lg border border-border">
          {/* Statut */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Statut</label>
            <select
              value={filters.statut}
              onChange={e => handleFilterChange('statut', e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">Tous les statuts</option>
              <option value="actif">Actif</option>
              <option value="suspendu">Suspendu</option>
              <option value="archive">Archivé</option>
            </select>
          </div>

          {/* Date début */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Du</label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={e => handleFilterChange('dateFrom', e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          {/* Date fin */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1.5">Au</label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={e => handleFilterChange('dateTo', e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          {/* Dossier */}
          {showDossierFilter && dossiers.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Dossier</label>
              <select
                value={filters.dossier}
                onChange={e => handleFilterChange('dossier', e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="">Tous les dossiers</option>
                {dossiers.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.numero ? `${d.numero} — ${d.titre || d.projet_nom}` : (d.titre || d.projet_nom)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}