"use client";

import React, { useState, useEffect } from 'react';
import { Sun, Cloud, CloudRain, Wind, MapPin, RefreshCw } from 'lucide-react';
import { SkeletonBlock } from '@/components/ui/StatePrimitives';

interface WeatherData {
  temperature: number;
  windspeed: number;
  weathercode: number;
}

export default function WeatherWidget() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [cityName, setCityName] = useState<string>('Lahore');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let ignore = false;

    const fetchWeather = async (lat: number, lon: number, fallbackCity?: string) => {
      try {
        setLoading(true);
        setError('');
        const weatherRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`
        );
        const weatherData = await weatherRes.json();
        if (ignore) return;
        setWeather(weatherData.current_weather);

        if (fallbackCity) {
          setCityName(fallbackCity);
        } else {
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`
          );
          const geoData = await geoRes.json();
          if (ignore) return;
          const city =
            geoData.address?.city ||
            geoData.address?.town ||
            geoData.address?.village ||
            geoData.address?.county ||
            'Your Location';
          setCityName(city);
        }
      } catch (err) {
        if (!ignore) {
          console.error('Weather fetch error:', err);
          setError('Unable to load weather');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    if (!navigator.geolocation) {
      fetchWeather(31.5204, 74.3587, 'Lahore');
      return () => {
        ignore = true;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchWeather(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        fetchWeather(31.5204, 74.3587, 'Lahore');
      },
      { timeout: 8000 }
    );

    return () => {
      ignore = true;
    };
  }, [retryTick]);

  const getWeatherIcon = (code: number) => {
    if (code === 0) return <Sun className="text-floodlight-amber" size={20} aria-hidden="true" />;
    if (code <= 3) return <Cloud className="text-studio-secondary" size={20} aria-hidden="true" />;
    return <CloudRain className="text-studio-secondary" size={20} aria-hidden="true" />;
  };

  if (loading) {
    return (
      <div className="bg-studio-surface border border-studio-border shadow-sm p-4 rounded-2xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <SkeletonBlock className="w-10 h-10 rounded-xl" />
          <div className="space-y-1.5">
            <SkeletonBlock className="h-3 w-20" />
            <SkeletonBlock className="h-5 w-12" />
          </div>
        </div>
        <SkeletonBlock className="h-4 w-16" />
      </div>
    );
  }

  if (error || !weather) {
    return (
      <div className="bg-studio-surface border border-studio-border shadow-sm p-4 rounded-2xl flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-studio-secondary">
          {error || 'Weather unavailable'}
        </p>
        <button
          type="button"
          onClick={() => setRetryTick((t) => t + 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-studio-muted hover:bg-studio-border text-studio-ink text-xs font-bold border border-studio-border transition-colors cursor-pointer"
        >
          <RefreshCw size={12} aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-studio-surface border border-studio-border shadow-sm p-4 rounded-2xl flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-studio-muted border border-studio-border rounded-xl">
          {getWeatherIcon(weather.weathercode)}
        </div>
        <div className="text-left">
          <p className="text-[11px] font-bold text-studio-subtle uppercase tracking-wider flex items-center gap-1">
            <MapPin size={10} className="text-turf-text" aria-hidden="true" />
            <span>{cityName}</span>
          </p>
          <p className="text-xl font-extrabold text-studio-ink tabular-nums">
            {Math.round(weather.temperature)}°C
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-xs font-semibold text-studio-secondary tabular-nums bg-studio-muted border border-studio-border px-2.5 py-1 rounded-lg">
        <Wind size={13} aria-hidden="true" />
        <span>{weather.windspeed} km/h</span>
      </div>
    </div>
  );
}
