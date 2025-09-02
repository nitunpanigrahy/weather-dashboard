console.log("VITE_OWM_API_KEY from Vite:", import.meta.env?.VITE_OWM_API_KEY);
function makeDemoWx() {
  const now = Math.floor(Date.now() / 1000);

  const hourly = Array.from({ length: 24 }, (_, i) => ({
    dt: now + i * 3600,
    temp: Math.round(22 + Math.sin(i / 3) * 4), // wiggle for variety
    weather: [{ icon: "01d", description: "clear sky" }],
  }));

  const icons = [
    { icon: "01d", description: "clear sky" },
    { icon: "02d", description: "few clouds" },
    { icon: "03d", description: "scattered clouds" },
    { icon: "10d", description: "light rain" },
    { icon: "13d", description: "snow" },
  ];
  const daily = Array.from({ length: 7 }, (_, i) => ({
    dt: now + i * 86400,
    temp: { max: 30 - i, min: 20 - i },
    weather: [icons[i % icons.length]],
  }));

  return {
    current: {
      temp: 26,
      feels_like: 27,
      humidity: 45,
      pressure: 1014,
      wind_speed: 3.2,
      weather: [{ icon: "01d", description: "clear sky" }],
    },
    hourly,
    daily,
  };
}

import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * React Weather Dashboard
 * ---------------------------------------------------------
 * Features
 * - City search with debounce (OpenWeatherMap Geocoding API)
 * - Current conditions + 7‑day forecast (One Call 3.0)
 * - Unit toggle (°C/°F)
 * - Use my location (Geolocation API)
 * - Recent searches
 * - Friendly loading & error states
 *
 * Setup
 * - Create React app (Vite/Next/CRA all fine). Example with Vite:
 *   npm create vite@latest weather-dashboard -- --template react
 *   cd weather-dashboard && npm install && npm install dayjs
 * - Put your OpenWeatherMap API key in a .env file:
 *   VITE_OWM_API_KEY=YOUR_KEY_HERE
 * - Replace App.jsx with this file's default export (or use as a page in Next.js)
 * - Run: npm run dev
 */

const OWM_ICON_URL = (icon) =>
  `https://openweathermap.org/img/wn/${icon}@2x.png`;

const unitsDefs = {
  metric: { label: "°C", speed: "m/s" },
  imperial: { label: "°F", speed: "mph" },
};

// Lightweight fetch helper
async function http(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  return r.json();
}

function useDebouncedValue(value, delay = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

function CitySearch({ onPick, apiKey }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const debounced = useDebouncedValue(q.trim());
  const abortRef = useRef();

  useEffect(() => {
    if (!debounced) {
      setResults([]);
      setErr("");
      return;
    }
    (async () => {
      try {
        setLoading(true);
        setErr("");
        if (abortRef.current) abortRef.current.abort();
        abortRef.current = new AbortController();
        const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
          debounced
        )}&limit=5&appid=${apiKey}`;
        const data = await http(url, { signal: abortRef.current.signal });
        setResults(data);
      } catch (e) {
        setErr("Could not search cities.");
      } finally {
        setLoading(false);
      }
    })();
  }, [debounced, apiKey]);

  return (
    <div className="w-full">
      <label className="block text-sm mb-1 font-medium">Search City</label>
      <input
        className="w-full border rounded-2xl px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
        placeholder="e.g., Dallas, London, Tokyo"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {loading && <p className="text-sm mt-2">Searching…</p>}
      {err && <p className="text-sm text-red-600 mt-2">{err}</p>}
      {!!results.length && (
        <ul className="mt-2 bg-white rounded-2xl shadow divide-y">
          {results.map((r, i) => (
            <li
              key={`${r.lat}-${r.lon}-${i}`}
              className="p-3 hover:bg-gray-50 cursor-pointer"
              onClick={() => {
                onPick(r);
                setResults([]);
                setQ(`${r.name}${r.state ? ", " + r.state : ""}, ${r.country}`);
              }}
            >
              <div className="font-medium">{r.name}</div>
              <div className="text-sm text-gray-600">
                {r.state ? `${r.state}, ` : ""}
                {r.country} · lat {r.lat.toFixed(2)}, lon {r.lon.toFixed(2)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CurrentCard({ data, units }) {
  if (!data) return null;
  const u = unitsDefs[units];
  const { temp, feels_like, humidity, pressure, wind_speed, weather } =
    data.current;
  const w = weather?.[0];
  return (
    <div className="rounded-2xl shadow p-5 bg-white">
      <div className="flex items-center gap-3">
        {w && (
          <img
            alt={w.description}
            src={OWM_ICON_URL(w.icon)}
            className="w-16 h-16"
          />
        )}
        <div>
          <div className="text-3xl font-semibold">
            {Math.round(temp)}
            {u.label}
          </div>
          <div className="text-gray-600 capitalize">{w?.description}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
        <Stat
          label="Feels like"
          value={`${Math.round(feels_like)}${u.label}`}
        />
        <Stat label="Humidity" value={`${humidity}%`} />
        <Stat label="Pressure" value={`${pressure} hPa`} />
        <Stat label="Wind" value={`${Math.round(wind_speed)} ${u.speed}`} />
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-gray-50 p-3">
      <div className="text-gray-500 text-xs">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function DayCard({ day, units }) {
  const u = unitsDefs[units];
  const date = new Date(day.dt * 1000);
  return (
    <div className="rounded-2xl border p-4 text-center bg-white">
      <div className="text-sm text-gray-600">
        {date.toLocaleDateString(undefined, { weekday: "short" })}
      </div>
      {day.weather?.[0] && (
        <img
          className="mx-auto w-12 h-12"
          src={OWM_ICON_URL(day.weather[0].icon)}
          alt={day.weather[0].description}
        />
      )}
      <div className="mt-1 font-semibold">
        {Math.round(day.temp.max)}
        {u.label} / {Math.round(day.temp.min)}
        {u.label}
      </div>
      <div className="text-xs text-gray-500 capitalize">
        {day.weather?.[0]?.description}
      </div>
    </div>
  );
}

function ForecastGrid({ data, units }) {
  if (!data?.daily?.length) return null;
  // skip today (index 0) to show next 7 days, or include all 7 including today
  const days = data.daily.slice(0, 7);
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
      {days.map((d, i) => (
        <DayCard key={d.dt + "-" + i} day={d} units={units} />
      ))}
    </div>
  );
}

function useLocalStorage(key, initial) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState];
}

function RecentChips({ items, onPick }) {
  if (!items?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((c, i) => (
        <button
          key={i}
          className="px-3 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-sm"
          onClick={() => onPick(c)}
          title={`${c.name}${c.state ? ", " + c.state : ""}, ${c.country}`}
        >
          {c.name}
          {c.state ? `, ${c.state}` : ""} {c.flag ? c.flag : ""}
        </button>
      ))}
    </div>
  );
}

export default function WeatherDashboard() {
  const apiKey = (import.meta?.env?.VITE_OWM_API_KEY || "").trim();
  const [units, setUnits] = useState("metric"); // "metric" | "imperial"
  const [place, setPlace] = useState(null); // { name, state, country, lat, lon }
  const [wx, setWx] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recent, setRecent] = useLocalStorage("wd_recent", []);

  const title = useMemo(() => {
    if (!place) return "Weather Dashboard";
    const base = `${place.name}${place.state ? ", " + place.state : ""}`;
    return `${base} · ${place.country}`;
  }, [place]);

  function groupDailyFromForecast(list) {
    const byDay = new Map();
    list.forEach((item) => {
      const key = new Date(item.dt * 1000).toISOString().slice(0, 10); // YYYY-MM-DD
      const arr = byDay.get(key) || [];
      arr.push(item);
      byDay.set(key, arr);
    });

    return Array.from(byDay.values())
      .slice(0, 7)
      .map((items) => {
        const temps = items.map((i) => i.main.temp);
        const max = Math.max(...temps);
        const min = Math.min(...temps);
        const mid = items[Math.floor(items.length / 2)];
        const w = (mid && mid.weather && mid.weather[0]) || {
          icon: "01d",
          description: "clear sky",
        };
        return {
          dt: items[0].dt,
          temp: { max, min },
          weather: [w],
        };
      });
  }

  async function fetchWeather(lat, lon) {
    setLoading(true);
    setError("");
    try {
      const u = units;
      const [current, forecast] = await Promise.all([
        http(
          `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=${u}&appid=${apiKey}`
        ),
        http(
          `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=${u}&appid=${apiKey}`
        ),
      ]);

      const wxData = {
        current: {
          temp: current.main.temp,
          feels_like: current.main.feels_like,
          humidity: current.main.humidity,
          pressure: current.main.pressure,
          wind_speed: current.wind.speed,
          weather: current.weather,
        },
        // 3-hour steps for the next 24 hours (8 entries)
        hourly: forecast.list.slice(0, 8).map((i) => ({
          dt: i.dt,
          temp: i.main.temp,
          weather: i.weather,
        })),
        // Aggregate forecast into daily min/max for the next ~5 days
        daily: groupDailyFromForecast(forecast.list),
      };

      setWx(wxData);
    } catch (e) {
      setError(e.message || "Unable to fetch weather.");
    } finally {
      setLoading(false);
    }
  }

  // If units change, refetch for current place
  useEffect(() => {
    if (place) fetchWeather(place.lat, place.lon);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units]);

  function pickPlace(c) {
    setPlace(c);
    fetchWeather(c.lat, c.lon);
    try {
      const flag = countryFlagEmoji(c.country);
      const entry = { ...c, flag };
      setRecent((prev) => {
        const dedup = [
          entry,
          ...prev.filter((p) => p.lat !== c.lat || p.lon !== c.lon),
        ];
        return dedup.slice(0, 8);
      });
    } catch {}
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords;
        try {
          // reverse geocode to a friendly name
          const url = `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${apiKey}`;
          const [city] = await http(url);
          if (city) pickPlace(city);
          else {
            setPlace({ name: "My Location", country: "", lat, lon });
            fetchWeather(lat, lon);
          }
        } catch {
          setPlace({ name: "My Location", country: "", lat, lon });
          fetchWeather(lat, lon);
        }
      },
      () => setError("Unable to get your location."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="min-h-screen p-5 sm:p-8 bg-gradient-to-b from-blue-50 to-sky-100">
      <div className="max-w-5xl mx-auto space-y-5">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">{title}</h1>
            <p className="text-gray-600 text-sm">
              Current conditions, 7‑day forecast, and more.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() =>
                setUnits((u) => (u === "metric" ? "imperial" : "metric"))
              }
              className="px-4 py-2 rounded-2xl bg-white shadow hover:shadow-md"
              title="Toggle units"
            >
              Units: {units === "metric" ? "°C / m/s" : "°F / mph"}
            </button>

            {/* NEW: Demo data button */}
            <button
              onClick={() => {
                setPlace({ name: "Demo City", country: "US", lat: 0, lon: 0 });
                setWx(makeDemoWx());
              }}
              className="px-4 py-2 rounded-2xl bg-gray-900 text-white shadow hover:opacity-90"
            >
              Load demo data
            </button>

            <button
              onClick={useMyLocation}
              className="px-4 py-2 rounded-2xl bg-blue-600 text-white shadow hover:opacity-90"
            >
              Use my location
            </button>
          </div>
        </header>

        <div className="grid sm:grid-cols-[1fr_auto] gap-5 items-start">
          <CitySearch onPick={pickPlace} apiKey={apiKey} />
          <div className="sm:mt-6">
            <RecentChips items={recent} onPick={pickPlace} />
          </div>
        </div>

        {loading && (
          <div className="rounded-2xl p-5 bg-white shadow">
            <p>Loading weather…</p>
          </div>
        )}
        {error && (
          <div className="rounded-2xl p-5 bg-white shadow border border-red-200">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {wx && (
          <>
            <CurrentCard data={wx} units={units} />
            <section className="space-y-3">
              <h2 className="text-lg font-semibold mt-3">7‑Day Forecast</h2>
              <ForecastGrid data={wx} units={units} />
            </section>
            <section className="rounded-2xl p-5 bg-white shadow">
              <h3 className="font-semibold mb-2">Today’s Hourly</h3>
              <HourlyScroller hours={wx.hourly?.slice(0, 24)} units={units} />
            </section>
          </>
        )}

        {!wx && !loading && !error && (
          <div className="rounded-2xl p-5 bg-white shadow">
            <p>Search for a city or use your location to begin.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function HourlyScroller({ hours = [], units }) {
  const u = unitsDefs[units];
  return (
    <div className="flex overflow-x-auto gap-3 pb-2">
      {hours.map((h, idx) => (
        <div
          key={idx}
          className="min-w-[88px] text-center border rounded-2xl p-3 bg-white"
        >
          <div className="text-xs text-gray-600">
            {new Date(h.dt * 1000).toLocaleTimeString([], { hour: "numeric" })}
          </div>
          {h.weather?.[0] && (
            <img
              className="mx-auto w-10 h-10"
              src={OWM_ICON_URL(h.weather[0].icon)}
              alt={h.weather[0].description}
            />
          )}
          <div className="font-medium">
            {Math.round(h.temp)}
            {u.label}
          </div>
        </div>
      ))}
    </div>
  );
}

// Utility: Convert ISO 3166 country code to emoji flag (best effort)
function countryFlagEmoji(code) {
  if (!code) return "";
  return code
    .toUpperCase()
    .split("")
    .map((c) => 127397 + c.charCodeAt())
    .map((cp) => String.fromCodePoint(cp))
    .join("");
}
