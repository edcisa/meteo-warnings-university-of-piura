const axios = require("axios");

const IGP_LAST_EARTHQUAKE_URL = "https://ultimosismo.igp.gob.pe/api/ultimo-sismo";
const TITULAR_SISMO_MAX_CHARS = 100;
const MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre"
];

function normalizeText(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function clampText(text, maxChars) {
  const value = normalizeText(text);
  if (value.length <= maxChars) return value;

  const sliced = value.slice(0, maxChars);
  const cut = sliced.lastIndexOf(" ");
  return (cut > Math.floor(maxChars * 0.6) ? sliced.slice(0, cut) : sliced).trim();
}

function formatMagnitude(value) {
  const raw = normalizeText(String(value || ""));
  return raw ? raw.replace(".", ",") : "";
}

function formatReference(reference) {
  return normalizeText(reference).replace(/^\d+\s*km\s+al\s+/i, "");
}

function formatDayMonth(dateIso) {
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) return "";

  return `${date.getUTCDate()} de ${MONTHS_ES[date.getUTCMonth()]}`;
}

function buildEarthquakeSourceText(evento) {
  return [
    `Codigo: ${evento.codigo}`,
    `Fecha y hora: ${evento.fechaHora}`,
    `Fecha resumida: ${evento.fechaDiaMes}`,
    `Magnitud: ${evento.magnitud}`,
    `Referencia: ${evento.referencia}`,
    `Profundidad: ${evento.profundidad} km`,
    `Intensidades: ${evento.intensidades}`
  ]
    .filter(Boolean)
    .join("\n");
}

async function getLatestEarthquake() {
  const response = await axios.get(IGP_LAST_EARTHQUAKE_URL, {
    timeout: 20000,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
    }
  });

  const event = response.data || {};
  const referencia = formatReference(event.referencia);
  const magnitud = formatMagnitude(event.magnitud);
  const profundidad = normalizeText(String(event.profundidad || ""));
  const fechaDiaMes = formatDayMonth(event.fecha_hora);

  const titularBase = `Sismo de magnitud ${magnitud} en ${referencia} el ${fechaDiaMes}`;

  const evento = {
    codigo: normalizeText(String(event.codigo || "")),
    fechaHora: normalizeText(String(event.fecha_hora || "")),
    fechaDiaMes,
    magnitud,
    referencia,
    profundidad,
    intensidades: normalizeText(String(event.intensidades || "")),
    mapaSismicoUrl: normalizeText(String(event.mapa_sismico_url || ""))
  };

  return {
    fuente: IGP_LAST_EARTHQUAKE_URL,
    urlConsulta: IGP_LAST_EARTHQUAKE_URL,
    evento,
    textoFuente: buildEarthquakeSourceText(evento),
    noticia: {
      titular: clampText(titularBase, TITULAR_SISMO_MAX_CHARS),
      limites: {
        titular: TITULAR_SISMO_MAX_CHARS
      }
    }
  };
}

module.exports = {
  IGP_LAST_EARTHQUAKE_URL,
  getLatestEarthquake
};