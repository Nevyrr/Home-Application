type Conditions = { weather_code: number; uv_index?: number };
type Forecast = { rain?: number[]; showers?: number[] };

export function outdoorAdvice(current: Conditions, forecast?: Forecast) {
  const uv = current.uv_index;
  const showUV = uv != null && Number.isFinite(uv) && uv > 2;
  const code = current.weather_code;
  const wet = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95
    || forecast?.rain?.some(mm => mm > 0) || forecast?.showers?.some(mm => mm > 0);

  const tips = [];
  if (showUV) tips.push("Mets de la crème solaire.");
  if (wet) tips.push("Prends un parapluie.");
  return {
    uv: showUV ? uv.toLocaleString("fr-FR") : undefined,
    advice: tips.join(" "),
  };
}
