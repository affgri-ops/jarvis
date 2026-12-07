/** Integraciones externas gratuitas (sin API key) con timeouts y degradación elegante. */

async function fetchJson<T>(url: string, timeoutMs = 7000): Promise<T> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/json", "user-agent": "JarvisAssistant/1.0" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

const WEATHER_CODES: Record<number, { label: string; icon: string }> = {
  0: { label: "cielo despejado", icon: "☀" },
  1: { label: "mayormente despejado", icon: "🌤" },
  2: { label: "parcialmente nublado", icon: "⛅" },
  3: { label: "nublado", icon: "☁" },
  45: { label: "niebla", icon: "🌫" },
  48: { label: "niebla con escarcha", icon: "🌫" },
  51: { label: "llovizna ligera", icon: "🌦" },
  53: { label: "llovizna moderada", icon: "🌦" },
  55: { label: "llovizna intensa", icon: "🌧" },
  61: { label: "lluvia ligera", icon: "🌦" },
  63: { label: "lluvia moderada", icon: "🌧" },
  65: { label: "lluvia fuerte", icon: "🌧" },
  71: { label: "nieve ligera", icon: "🌨" },
  73: { label: "nieve moderada", icon: "🌨" },
  75: { label: "nieve intensa", icon: "❄" },
  80: { label: "chubascos", icon: "🌦" },
  81: { label: "chubascos moderados", icon: "🌧" },
  82: { label: "chubascos violentos", icon: "⛈" },
  95: { label: "tormenta eléctrica", icon: "⛈" },
  96: { label: "tormenta con granizo", icon: "⛈" },
  99: { label: "tormenta con granizo fuerte", icon: "⛈" },
};

export type WeatherResult = {
  city: string;
  country: string;
  temperature: number;
  apparent: number;
  humidity: number;
  wind: number;
  code: number;
  description: string;
  icon: string;
  max: number;
  min: number;
  unit: string;
};

export async function getWeather(city: string, unit: "metric" | "imperial"): Promise<WeatherResult> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    city,
  )}&count=1&language=es&format=json`;
  const geo = await fetchJson<{
    results?: { name: string; country?: string; latitude: number; longitude: number }[];
  }>(geoUrl);

  const place = geo.results?.[0];
  if (!place) throw new Error("No encontré esa ciudad");

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1` +
    `&temperature_unit=${unit === "imperial" ? "fahrenheit" : "celsius"}` +
    `&wind_speed_unit=${unit === "imperial" ? "mph" : "kmh"}`;

  const forecast = await fetchJson<{
    current: {
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
    };
    daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
  }>(forecastUrl);

  const info = WEATHER_CODES[forecast.current.weather_code] ?? { label: "condiciones variables", icon: "🌡" };

  return {
    city: place.name,
    country: place.country ?? "",
    temperature: Math.round(forecast.current.temperature_2m),
    apparent: Math.round(forecast.current.apparent_temperature),
    humidity: Math.round(forecast.current.relative_humidity_2m),
    wind: Math.round(forecast.current.wind_speed_10m),
    code: forecast.current.weather_code,
    description: info.label,
    icon: info.icon,
    max: Math.round(forecast.daily.temperature_2m_max[0] ?? forecast.current.temperature_2m),
    min: Math.round(forecast.daily.temperature_2m_min[0] ?? forecast.current.temperature_2m),
    unit: unit === "imperial" ? "°F" : "°C",
  };
}

export type WikiResult = { title: string; extract: string; url: string };

export async function getWikiSummary(query: string): Promise<WikiResult> {
  const direct = await fetchJson<{ title?: string; extract?: string; content_urls?: { desktop?: { page?: string } } }>(
    `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`,
    6000,
  ).catch(() => null);

  if (direct?.extract) {
    return {
      title: direct.title ?? query,
      extract: direct.extract,
      url: direct.content_urls?.desktop?.page ?? `https://es.wikipedia.org/wiki/${encodeURIComponent(query)}`,
    };
  }

  const search = await fetchJson<{
    query?: { search?: { title: string }[] };
  }>(
    `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query,
    )}&format=json&origin=*&srlimit=1`,
    6000,
  );

  const title = search.query?.search?.[0]?.title;
  if (!title) throw new Error("Sin resultados");

  const summary = await fetchJson<{ title?: string; extract?: string; content_urls?: { desktop?: { page?: string } } }>(
    `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
    6000,
  );

  return {
    title: summary.title ?? title,
    extract: summary.extract ?? "Encontré el artículo, pero no pude leer el resumen.",
    url: summary.content_urls?.desktop?.page ?? `https://es.wikipedia.org/wiki/${encodeURIComponent(title)}`,
  };
}

export type SearchResult = { query: string; abstract?: string; source?: string; url: string };

export async function getWebSearch(query: string): Promise<SearchResult> {
  try {
    const data = await fetchJson<{
      AbstractText?: string;
      AbstractURL?: string;
      Heading?: string;
    }>(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`, 6000);
    if (data.AbstractText) {
      return {
        query,
        abstract: data.AbstractText,
        source: data.Heading,
        url: data.AbstractURL ?? `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
      };
    }
  } catch {
    // seguimos con el fallback de enlaces
  }
  return {
    query,
    url: `https://duckduckgo.com/?q=${encodeURIComponent(query)}`,
  };
}

export type TranslationResult = { translated: string; source: string; target: string };

export async function translateText(
  text: string,
  source: string,
  target: string,
): Promise<TranslationResult> {
  const data = await fetchJson<{ responseData?: { translatedText?: string }; responseStatus?: number }>(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${source}|${target}`,
    7000,
  );
  const translated = data.responseData?.translatedText?.trim();
  if (!translated) throw new Error("El servicio de traducción no devolvió texto");
  return { translated, source, target };
}
