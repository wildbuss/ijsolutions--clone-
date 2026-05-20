import CollapsibleSection from '../shared/CollapsibleSection';
import { CloudSun } from 'lucide-react';

const inputCls = "w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 hover:border-primary hover:bg-primary/5 transition-colors cursor-pointer";
const labelCls = "block text-xs font-medium text-muted-foreground mb-1";

const METEO_CONDITIONS = [
  'Ensoleillé', 'Partiellement nuageux', 'Nuageux', 'Couvert',
  'Brouillard', 'Bruine', 'Pluie légère', 'Pluie forte',
  'Orage', 'Neige légère', 'Neige forte', 'Grésil', 'Verglas',
];

const DIR_VENT = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];

/**
 * Module "Informations administratives" pour le formulaire d'inspection.
 * Section 1 : Météo AM + PM
 * Section 2 : Température AM / PM / Ressentie
 * Section 3 : Conditions météo (vents, rafales, humidité, direction)
 *
 * Props: value (objet), onChange (fn)
 */
export default function InspectionInfosAdmin({ value = {}, onChange }) {
  const h = (k, v) => onChange({ ...value, [k]: v });

  return (
    <CollapsibleSection
      title="Informations administratives"
      defaultOpen={false}
      icon={CloudSun}
      iconColor="text-sky-500"
    >
      <div className="mt-3 space-y-5">

        {/* ── SECTION 1 : Météo AM / PM ── */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Section 1 — Conditions météo</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Météo AM</label>
              <select
                value={value.meteo_am || ''}
                onChange={e => h('meteo_am', e.target.value)}
                className={inputCls}
              >
                <option value="">— Sélectionner —</option>
                {METEO_CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Météo PM</label>
              <select
                value={value.meteo_pm || ''}
                onChange={e => h('meteo_pm', e.target.value)}
                className={inputCls}
              >
                <option value="">— Sélectionner —</option>
                {METEO_CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* ── SECTION 2 : Température ── */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Section 2 — Température extérieure (°C)</p>
          <div className="flex flex-wrap gap-4">
            {[
              { key: 'temp_am', label: 'AM' },
              { key: 'temp_pm', label: 'PM' },
              { key: 'temp_ressentie', label: 'Ressentie' },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                <span className="text-muted-foreground w-20">{label}</span>
                <input
                  type="number"
                  step="0.1"
                  value={value[key] ?? ''}
                  onChange={e => h(key, e.target.value)}
                  placeholder="—"
                  className="w-24 px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 hover:border-primary hover:bg-primary/5 transition-colors"
                />
                <span className="text-xs text-muted-foreground">°C</span>
              </label>
            ))}
          </div>
        </div>

        {/* ── SECTION 3 : Vents / Rafales / Humidité / Direction ── */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Section 3 — Données météo détaillées</p>
          <div className="grid grid-cols-3 gap-3">
            {/* Colonne 1 : Vent + Dir Vent */}
            <div className="space-y-2">
              <div>
                <label className={labelCls}>Vent (km/h)</label>
                <input
                  type="number" min="0" step="1"
                  value={value.vent_kmh ?? ''}
                  onChange={e => h('vent_kmh', e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 hover:border-primary hover:bg-primary/5 transition-colors"
                />
              </div>
              <div>
                <label className={labelCls}>Dir. Vent</label>
                <select
                  value={value.direction_vent || ''}
                  onChange={e => h('direction_vent', e.target.value)}
                  className={inputCls}
                >
                  <option value="">—</option>
                  {DIR_VENT.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>

            {/* Colonne 2 : Rafales */}
            <div>
              <label className={labelCls}>Rafales (km/h)</label>
              <input
                type="number" min="0" step="1"
                value={value.rafales_kmh ?? ''}
                onChange={e => h('rafales_kmh', e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 hover:border-primary hover:bg-primary/5 transition-colors"
              />
            </div>

            {/* Colonne 3 : Humidité */}
            <div>
              <label className={labelCls}>Humidité (%)</label>
              <input
                type="number" min="0" max="100" step="1"
                value={value.humidite ?? ''}
                onChange={e => h('humidite', e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 hover:border-primary hover:bg-primary/5 transition-colors"
              />
            </div>
          </div>
        </div>

      </div>
    </CollapsibleSection>
  );
}
