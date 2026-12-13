import { useEffect, useState } from "react";
import { outdoorAdvice } from "../utils/weather.ts";

const massy = { city: "Massy", latitude: "48.73", longitude: "2.27" };
const interval = 15 * 60_000;

function sky(code: number, day: boolean) {
  if (code === 0) return day ? ["sun", "Ensoleillé"] : ["moon", "Ciel dégagé"];
  if (code <= 2) return [day ? "cloud-sun" : "cloud-moon", "Éclaircies"];
  if (code === 3) return ["cloud", "Couvert"];
  if (code <= 48) return ["smog", "Brouillard"];
  if (code <= 57) return ["cloud-rain", "Bruine"];
  if (code >= 95) return ["cloud-bolt", "Orage"];
  if ((code >= 71 && code <= 77) || code >= 85) return ["snowflake", "Neige"];
  return ["cloud-showers-heavy", code >= 80 ? "Averses" : "Pluie"];
}

async function locate(signal: AbortSignal) {
  if (!navigator.geolocation) return massy;
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000, maximumAge: interval }));
  const latitude = coords.latitude.toFixed(2);
  const longitude = coords.longitude.toFixed(2);
  const query = new URLSearchParams({ latitude, longitude, localityLanguage: "fr" });
  const result = await fetch("https://api.bigdatacloud.net/data/reverse-geocode-client?" + query, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
  });
  if (!result.ok) return massy;
  const place = await result.json();
  const city = place.city || place.locality;
  return city ? { city, latitude, longitude } : massy;
}

export default function Weather() {
  const [report, setReport] = useState<{
    city: string; temperature: number; icon: string; label: string; uv?: string; advice: string;
  }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let last = 0;
    async function refresh() {
      if (document.hidden || signal.aborted || Date.now() - last < interval) return;
      last = Date.now();
      const { city, latitude, longitude } = await locate(signal).catch(() => massy);
      if (signal.aborted) return;
      try {
        const query = new URLSearchParams({
          latitude, longitude,
          current: "temperature_2m,weather_code,is_day,uv_index",
          minutely_15: "rain,showers",
          forecast_minutely_15: "13", // Maintenant et les 12 prochains quarts d’heure.
        });
        const response = await fetch("https://api.open-meteo.com/v1/forecast?" + query, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
        });
        if (!response.ok) throw Error();
        const { current, minutely_15 } = await response.json();
        if (!Number.isFinite(current.temperature_2m) || !Number.isFinite(current.weather_code)) throw Error();
        const [icon, label] = sky(current.weather_code, current.is_day === 1);
        setReport({ city, temperature: Math.round(current.temperature_2m), icon, label, ...outdoorAdvice(current, minutely_15) });
        setFailed(false);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    const start = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearTimeout(start);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  if (failed || !report) return <span className="home-weather">{failed ? "Météo indisponible" : "Météo…"}</span>;
  return <span className="home-weather">
    <i className={"fa-solid fa-" + report.icon} aria-hidden />
    <strong>{report.temperature} °C</strong>
    <span>{report.city} · {report.label}</span>
    {report.advice && <span className="weather-advice">
      {report.uv && <b>UV {report.uv} · </b>}{report.advice}
    </span>}
  </span>;
}
