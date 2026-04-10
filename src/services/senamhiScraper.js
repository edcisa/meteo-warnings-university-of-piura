const axios = require("axios");
const cheerio = require("cheerio");

const BASE_URL = "https://www.senamhi.gob.pe";
const AVISO_LIST_URL = `${BASE_URL}/?p=aviso-meteorologico`;

function normalizeText(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function toAbsoluteUrl(relativeOrAbsolute) {
  if (!relativeOrAbsolute) return "";
  if (relativeOrAbsolute.startsWith("http")) return relativeOrAbsolute;
  const cleaned = relativeOrAbsolute.replace(/^\.\//, "");
  return `${BASE_URL}/${cleaned}`;
}

function extractAvisoNumber(avisoText) {
  const match = (avisoText || "").match(/(\d{2,4})/);
  return match ? match[1] : "";
}

async function fetchHtml(url) {
  const response = await axios.get(url, {
    timeout: 20000,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
    }
  });

  return response.data;
}

function buildAvisoListUrl(departamento = "") {
  const url = new URL(AVISO_LIST_URL);
  if (departamento) {
    url.searchParams.set("dp", departamento);
  }
  return url.toString();
}

function extractDepartmentsFromScript(html) {
  const list = [];
  const scriptMatch = html.match(/const\s+regions\s*=\s*\[([\s\S]*?)\];/i);
  if (!scriptMatch) return list;

  const arrayBody = scriptMatch[1];
  const objectRe = /\{\s*([^}]+)\s*\}/g;
  let objectMatch = objectRe.exec(arrayBody);
  while (objectMatch) {
    const objectText = objectMatch[1];
    const valueMatch = objectText.match(/value:\s*['\"]([^'\"]+)['\"]/i);
    const labelMatch = objectText.match(/label:\s*['\"]([^'\"]+)['\"]/i);

    const codigo = normalizeText(valueMatch ? valueMatch[1] : "");
    const nombre = normalizeText(labelMatch ? labelMatch[1] : "");

    if (codigo && nombre) {
      list.push({ codigo, nombre });
    }

    objectMatch = objectRe.exec(arrayBody);
  }

  return list;
}

async function getDepartamentos() {
  const html = await fetchHtml(AVISO_LIST_URL);
  const departamentos = extractDepartmentsFromScript(html);

  if (!departamentos.length) {
    return [];
  }

  return departamentos;
}

async function getAvisos(limit = 10, departamento = "", soloVigentes = true) {
  const html = await fetchHtml(buildAvisoListUrl(departamento));
  const $ = cheerio.load(html);

  const rows = [];

  $("#table_id tbody tr").each((_, row) => {
    const $row = $(row);
    const cells = $row.find("td");
    if (cells.length < 7) return;

    const titleAnchor = $row.find("td").eq(0).find("a").first();
    const detailHref = titleAnchor.attr("href");

    const title = normalizeText(cells.eq(0).text());
    const avisoText = normalizeText(cells.eq(1).text());
    const issueDate = normalizeText(cells.eq(2).text());
    const startDate = normalizeText(cells.eq(3).text());
    const endDate = normalizeText(cells.eq(4).text());
    const duration = normalizeText(cells.eq(5).text());
    const level = normalizeText(cells.eq(6).text());

    rows.push({
      avisoNumero: extractAvisoNumber(avisoText),
      avisoTexto: avisoText,
      titulo: title,
      urlDetalle: toAbsoluteUrl(detailHref),
      vigente: /vigente/i.test(avisoText) || cells.eq(0).hasClass("vigente"),
      fechaEmision: issueDate,
      fechaInicio: startDate,
      fechaFin: endDate,
      vigenciaHoras: duration,
      nivel: level
    });
  });

  const dataset = soloVigentes ? rows.filter((item) => item.vigente) : rows;
  return dataset.slice(0, Math.max(1, Number(limit) || 10));
}

function findFieldByLabel($scope, labelStartsWith) {
  const strong = $scope
    .find("strong")
    .filter((_, el) => normalizeText($scope.find(el).text()).toLowerCase().startsWith(labelStartsWith.toLowerCase()))
    .first();

  if (!strong.length) return "";

  const full = normalizeText(strong.parent().text());
  const label = normalizeText(strong.text());
  return normalizeText(full.replace(label, ""));
}

function getMainAvisoScope($, avisoUrl = "") {
  try {
    const url = new URL(avisoUrl);
    const avisoRecordId = url.searchParams.get("b") || "";

    if (avisoRecordId) {
      const matchingAnchor = $("#table_id tbody tr td a")
        .filter((_, el) => {
          const href = $(el).attr("href") || "";
          return href.includes(`b=${avisoRecordId}`);
        })
        .first();

      if (matchingAnchor.length) {
        const row = matchingAnchor.closest("tr");
        const avisoText = normalizeText(row.find("td").eq(1).text());
        const avisoNumber = extractAvisoNumber(avisoText);
        const year = (url.searchParams.get("a") || "").trim();

        if (avisoNumber && year) {
          const targetTabId = `tabs-${avisoNumber}${year}`;
          const exactTab = $(`#${targetTabId}`).first();
          if (exactTab.length) return exactTab;
        }
      }
    }
  } catch (_) {
    // Fallbacks below handle malformed URLs or unexpected markup changes.
  }

  const activeTab = $(".tab-content .tab-pane.active").first();
  if (activeTab.length) return activeTab;

  const firstAvisoTitle = $("h1.aviso-vigente").first();
  if (firstAvisoTitle.length) return firstAvisoTitle.closest("div");

  return $("body");
}

async function getAvisoDetail(avisoUrl) {
  const html = await fetchHtml(avisoUrl);
  const $ = cheerio.load(html);
  const $scope = getMainAvisoScope($, avisoUrl);

  const headerText = normalizeText($scope.find("h2").first().text());
  const title = normalizeText($scope.find("h1.aviso-vigente").first().text()) || normalizeText($("h1.aviso-vigente").first().text());

  const numberMatch = headerText.match(/N\D*(\d{2,4})/i);
  const levelMatch = headerText.match(/(AMARILLO|NARANJA|ROJO)/i);

  const summaryBlock = $scope
    .find("div, p")
    .map((_, el) => normalizeText($(el).text()))
    .get()
    .find((text) => text.toLowerCase().includes("senamhi informa") && text.length > 80) || "";

  const forecastParagraphs = $scope
    .find("p[align='justify']")
    .map((_, el) => normalizeText($(el).text()))
    .get()
    .filter((text) => text.length > 30)
    .slice(0, 5);

  const detail = {
    urlFuente: avisoUrl,
    titulo: title,
    avisoNumero: numberMatch ? numberMatch[1] : "",
    nivel: levelMatch ? levelMatch[1].toUpperCase() : "",
    fechaEmision: findFieldByLabel($scope, "Fecha de emision"),
    inicioEvento: findFieldByLabel($scope, "Inicio del evento"),
    finEvento: findFieldByLabel($scope, "Fin del evento"),
    periodoVigencia: findFieldByLabel($scope, "Periodo de vigencia"),
    resumen: summaryBlock,
    pronosticoDetallado: forecastParagraphs
  };

  const rawSourceText = [
    `Titulo: ${detail.titulo}`,
    `Aviso numero: ${detail.avisoNumero}`,
    `Nivel: ${detail.nivel}`,
    `Fecha de emision: ${detail.fechaEmision}`,
    `Inicio del evento: ${detail.inicioEvento}`,
    `Fin del evento: ${detail.finEvento}`,
    `Periodo de vigencia: ${detail.periodoVigencia}`,
    `Resumen: ${detail.resumen}`,
    "Pronostico detallado:",
    ...detail.pronosticoDetallado.map((line, idx) => `${idx + 1}. ${line}`)
  ]
    .filter(Boolean)
    .join("\n");

  return {
    ...detail,
    textoFuente: rawSourceText
  };
}

module.exports = {
  BASE_URL,
  AVISO_LIST_URL,
  getDepartamentos,
  getAvisos,
  getAvisoDetail
};
