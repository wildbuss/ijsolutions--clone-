import { useState, useEffect } from 'react';
import { Cloud, Sun, CloudRain, CloudSnow, Wind, Thermometer, CloudLightning, Droplets } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const WEATHER_ICONS = {
  '01': Sun,
  '02': Cloud,
  '03': Cloud,
  '04': Cloud,
  '09': CloudRain,
  '10': CloudRain,
  '11': CloudLightning,
  '13': CloudSnow,
  '50': Wind,
};

const WEATHER_COLORS = {
  '01': 'text-yellow-500',
  '02': 'text-blue-400',
  '03': 'text-gray-400',
  '04': 'text-gray-500',
  '09': 'text-blue-500',
  '10': 'text-blue-600',
  '11': 'text-purple-500',
  '13': 'text-sky-400',
  '50': 'text-gray-400',
};

export default function MeteoWidget() {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        // Montréal coordinates (Interlag Construction - QC)
        const res = await fetch(
          'https://wttr.in/Montreal?format=j1'
        );
        if (!res.ok) throw new Error('Météo indisponible');
        const data = await res.json();
        const current = data.current_condition?.[0];
        if (!current) throw new Error('Données météo manquantes');
        setWeather({
          temp: current.temp_C,
          feelsLike: current.FeelsLikeC,
          desc: current.lang_fr?.[0]?.value || current.weatherDesc?.[0]?.value || '—',
          humidity: current.humidity,
          windSpeed: current.windspeedKmph,
          code: current.weatherCode,
          icon: getIconCode(parseInt(current.weatherCode)),
        });
      } catch (e) {
        // Fallback: use OpenMeteo (no API key needed)
        try {
          const r = await fetch(
            'https://api.open-meteo.com/v1/forecast?latitude=45.5017&longitude=-73.5673&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=America%2FToronto'
          );
          const d = await r.json();
          const c = d.current;
          setWeather({
            temp: Math.round(c.temperature_2m),
            feelsLike: Math.round(c.apparent_temperature),
            desc: wmoDescription(c.weather_code),
            humidity: c.relative_humidity_2m,
            windSpeed: Math.round(c.wind_speed_10m),
            icon: wmoIconCode(c.weather_code),
          });
        } catch {
          setError('Météo indisponible');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchWeather();
  }, []);

  const getIconCode = (code) => {
    if (code >= 200 && code < 300) return '11';
    if (code >= 300 && code < 400) return '09';
    if (code >= 500 && code < 600) return '10';
    if (code >= 600 && code < 700) return '13';
    if (code >= 700 && code < 800) return '50';
    if (code === 800) return '01';
    if (code > 800) return '04';
    return '02';
  };

  const wmoIconCode = (code) => {
    if (code === 0) return '01';
    if (code <= 2) return '02';
    if (code <= 49) return '50';
    if (code <= 67) return '10';
    if (code <= 77) return '13';
    if (code <= 82) return '09';
    if (code <= 99) return '11';
    return '03';
  };

  const wmoDescription = (code) => {
    if (code === 0) return 'Ciel dégagé';
    if (code <= 2) return 'Partiellement nuageux';
    if (code <= 3) return 'Couvert';
    if (code <= 49) return 'Brouillard';
    if (code <= 57) return 'Bruine';
    if (code <= 67) return 'Pluie';
    if (code <= 77) return 'Neige';
    if (code <= 82) return 'Averses';
    if (code <= 99) return 'Orage';
    return '—';
  };

  if (loading) return (
    <div className="bg-card border border-border rounded-xl p-5 animate-pulse">
      <div className="h-4 bg-muted rounded w-24 mb-3" />
      <div className="h-10 bg-muted rounded w-20 mb-2" />
      <div className="h-3 bg-muted rounded w-32" />
    </div>
  );

  if (error || !weather) return (
    <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-3 text-muted-foreground text-sm">
      <Cloud className="w-5 h-5" />
      <span>Météo indisponible</span>
    </div>
  );

  const iconKey = weather.icon || '02';
  const Icon = WEATHER_ICONS[iconKey] || Cloud;
  const iconColor = WEATHER_COLORS[iconKey] || 'text-blue-400';

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
            Météo — Montréal
          </p>
          <div className="flex items-end gap-2">
            <span className="text-4xl font-black text-foreground">{weather.temp}°</span>
            <span className="text-sm text-muted-foreground mb-1">Ressenti {weather.feelsLike}°C</span>
          </div>
          <p className="text-sm font-medium text-foreground mt-0.5 capitalize">{weather.desc}</p>
        </div>
        <div className={`w-14 h-14 rounded-2xl bg-muted/60 flex items-center justify-center flex-shrink-0`}>
          <Icon className={`w-8 h-8 ${iconColor}`} />
        </div>
      </div>
      <div className="flex gap-4 mt-4 pt-3 border-t border-border">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Droplets className="w-3.5 h-3.5 text-blue-500" />
          <span>{weather.humidity}% humidité</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Wind className="w-3.5 h-3.5 text-gray-400" />
          <span>{weather.windSpeed} km/h</span>
        </div>
      </div>
    </div>
  );
}