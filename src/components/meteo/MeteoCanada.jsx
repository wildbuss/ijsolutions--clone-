import { useState, useEffect } from 'react';
import { Cloud, CloudRain, CloudSnow, Sun, Wind, Droplets, Thermometer, RefreshCw, MapPin, AlertTriangle } from 'lucide-react';

// Stations météo Canada populaires (codes de ville Open-Meteo pour le Canada)
const STATIONS = [
  { label: 'Montréal, QC',   lat: 45.5017,  lon: -73.5673 },
  { label: 'Québec, QC',     lat: 46.8139,  lon: -71.2080 },
  { label: 'Ottawa, ON',     lat: 45.4215,  lon: -75.6972 },
  { label: 'Toronto, ON',    lat: 43.6532,  lon: -79.3832 },
  { label: 'Vancouver, BC',  lat: 49.2827,  lon: -123.1207 },
  { label: 'Calgary, AB',    lat: 51.0447,  lon: -114.0719 },
  { label: 'Laval, QC',      lat: 45.6066,  lon: -73.7124 },
  { label: 'Gatineau, QC',   lat: 45.4765,  lon: -75.7013 },
  { label: 'Sherbrooke, QC', lat: 45.4042,  lon: -71.8929 },
  { label: 'Saguenay, QC',   lat: 48.4279,  lon: -71.0686 },
];

// WMO weather code → description FR + icône
function wmoInfo(code, isDay = true) {
  if (code === 0)  return { label: 'Ensoleillé',         Icon: Sun };
  if (code <= 2)   return { label: 'Partiellement nuageux', Icon: Cloud };
  if (code === 3)  return { label: 'Couvert',            Icon: Cloud };
  if (code <= 49)  return { label: 'Brouillard',         Icon: Cloud };
  if (code <= 59)  return { label: 'Bruine',             Icon: CloudRain };
  if (code <= 69)  return { label: 'Pluie',              Icon: CloudRain };
  if (code <= 79)  return { label: 'Neige',              Icon: CloudSnow };
  if (code <= 84)  return { label: 'Averses',            Icon: CloudRain };
  if (code <= 99)  return { label: 'Orage',              Icon: AlertTriangle };
  return { label: 'Inconnu', Icon: Cloud };
}

function windDir(deg) {
  const dirs = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'];
  return dirs[Math.round(deg / 22.5) % 16];
}

export default function MeteoCanada() {
  const [station, setStation] = useState(STATIONS[0]);
  const [meteo, setMeteo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchMeteo = async (s = station) => {
    setLoading(true);
    setError('');
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lon}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation,weather_code,is_day` +
        `&hourly=temperature_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code` +
        `&timezone=America%2FToronto&forecast_days=5&wind_speed_unit=kmh&temperature_unit=celsius`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Erreur réseau');
      const data = await res.json();
      setMeteo(data);
      setLastUpdated(new Date());
    } catch (e) {
      setError('Impossible de récupérer les données météo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMeteo(station); }, [station]);

  const cur = meteo?.current;
  const daily = meteo?.daily;
  const { label: condLabel, Icon: CondIcon } = cur ? wmoInfo(cur.weather_code, cur.is_day) : { label: '—', Icon: Cloud };

  const DAYS_FR_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-gradient-to-r from-sky-50 to-blue-50 dark:from-sky-950/30 dark:to-blue-950/30">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-sky-600" />
          <span className="text-sm font-semibold text-foreground">Météo Canada — Temps réel</span>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-[10px] text-muted-foreground hidden sm:block">
              Mis à jour {lastUpdated.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            onClick={() => fetchMeteo()}
            disabled={loading}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground disabled:opacity-40"
            title="Actualiser"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Sélecteur de ville */}
        <select
          value={station.label}
          onChange={e => setStation(STATIONS.find(s => s.label === e.target.value))}
          className="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 hover:border-primary hover:bg-primary/5 transition-colors"
        >
          {STATIONS.map(s => <option key={s.label} value={s.label}>{s.label}</option>)}
        </select>

        {error && (
          <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {loading && !meteo && (
          <div className="flex items-center justify-center py-8 text-muted-foreground text-sm gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" /> Chargement…
          </div>
        )}

        {cur && !error && (
          <>
            {/* Conditions actuelles */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-sky-100 dark:bg-sky-900/40 flex items-center justify-center">
                  <CondIcon className="w-9 h-9 text-sky-600" />
                </div>
                <div>
                  <div className="text-4xl font-bold text-foreground leading-none">
                    {Math.round(cur.temperature_2m)}°C
                  </div>
                  <div className="text-sm text-muted-foreground mt-0.5">{condLabel}</div>
                  <div className="text-xs text-muted-foreground">
                    Ressenti {Math.round(cur.apparent_temperature)}°C
                  </div>
                </div>
              </div>
              {/* Stats rapides */}
              <div className="text-right space-y-1">
                <div className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
                  <Droplets className="w-3.5 h-3.5 text-blue-400" />
                  <span>Humidité {cur.relative_humidity_2m}%</span>
                </div>
                <div className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
                  <Wind className="w-3.5 h-3.5 text-slate-400" />
                  <span>Vents {Math.round(cur.wind_speed_10m)} km/h {windDir(cur.wind_direction_10m)}</span>
                </div>
                <div className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
                  <Wind className="w-3.5 h-3.5 text-slate-300" />
                  <span>Rafales {Math.round(cur.wind_gusts_10m)} km/h</span>
                </div>
                {cur.precipitation > 0 && (
                  <div className="flex items-center justify-end gap-1.5 text-xs text-blue-600 font-medium">
                    <CloudRain className="w-3.5 h-3.5" />
                    <span>Précip. {cur.precipitation} mm</span>
                  </div>
                )}
              </div>
            </div>

            {/* Prévisions 5 jours */}
            {daily && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Prévisions 5 jours</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {daily.time.slice(0, 5).map((date, i) => {
                    const d = new Date(date + 'T12:00:00');
                    const { Icon: DayIcon } = wmoInfo(daily.weather_code[i], true);
                    const isToday = i === 0;
                    return (
                      <div key={date} className={`flex flex-col items-center gap-1 p-2 rounded-xl text-center ${isToday ? 'bg-primary/10 border border-primary/20' : 'bg-muted/40'}`}>
                        <span className={`text-[10px] font-semibold ${isToday ? 'text-primary' : 'text-muted-foreground'}`}>
                          {isToday ? "Auj." : DAYS_FR_SHORT[d.getDay()]}
                        </span>
                        <DayIcon className={`w-5 h-5 ${isToday ? 'text-primary' : 'text-muted-foreground'}`} />
                        <div className="text-xs font-bold text-foreground">{Math.round(daily.temperature_2m_max[i])}°</div>
                        <div className="text-[10px] text-muted-foreground">{Math.round(daily.temperature_2m_min[i])}°</div>
                        {daily.precipitation_sum[i] > 0 && (
                          <div className="text-[9px] text-blue-500 font-medium">{daily.precipitation_sum[i]}mm</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Source */}
            <p className="text-[10px] text-muted-foreground text-center pt-1">
              Source : Open-Meteo · Données ouvertes Environnement Canada
            </p>
          </>
        )}
      </div>
    </div>
  );
}