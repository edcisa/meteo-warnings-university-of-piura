const avisosContainer = document.getElementById("avisos");
const estado = document.getElementById("estado");
const limitInput = document.getElementById("limit");
const btnRedactar = document.getElementById("btn-redactar");
const loadingRedaccionEl = document.getElementById("loading-redaccion");
const titularEl = document.getElementById("titular");
const contadorTitularEl = document.getElementById("contador-titular");
const fuenteScrapingEl = document.getElementById("fuente-scraping");
const fuenteRedaccionEl = document.getElementById("fuente-redaccion");
const tabAvisosEl = document.getElementById("tab-avisos");
const tabSismosEl = document.getElementById("tab-sismos");
const panelAvisosEl = document.getElementById("panel-avisos");
const panelSismosEl = document.getElementById("panel-sismos");
const btnSismoEl = document.getElementById("btn-sismo");
const loadingSismoEl = document.getElementById("loading-sismo");
const estadoSismoEl = document.getElementById("estado-sismo");
const fuenteSismoEl = document.getElementById("fuente-sismo");
const titularSismoEl = document.getElementById("titular-sismo");
const contadorTitularSismoEl = document.getElementById("contador-titular-sismo");
const detalleSismoEl = document.getElementById("detalle-sismo");
const loadingSismoIaEl = document.getElementById("loading-sismo-ia");
const estadoSismoIaEl = document.getElementById("estado-sismo-ia");
const btnZeroShotEl = document.getElementById("btn-zero-shot");
const btnOneShotEl = document.getElementById("btn-one-shot");
const btnFewShotEl = document.getElementById("btn-few-shot");
const promptZeroShotEl = document.getElementById("prompt-zero-shot");
const promptOneShotEl = document.getElementById("prompt-one-shot");
const promptFewShotEl = document.getElementById("prompt-few-shot");
const resultadoZeroShotEl = document.getElementById("resultado-zero-shot");
const resultadoOneShotEl = document.getElementById("resultado-one-shot");
const resultadoFewShotEl = document.getElementById("resultado-few-shot");

let aiConfigured = false;
let loadingRedaccion = false;
let loadingSismo = false;
let loadingSismoIa = false;

function updateCounters(limits = { titular: 100 }) {
  const titulo = titularEl.textContent || "";
  contadorTitularEl.textContent = `Titular: ${titulo.length}/${limits.titular} caracteres`;
}

function updateSismoCounter(limits = { titular: 100 }) {
  const titulo = titularSismoEl.textContent || "";
  contadorTitularSismoEl.textContent = `Titular: ${titulo.length}/${limits.titular} caracteres`;
}

function setEstado(texto) {
  estado.textContent = texto;
}

function setEstadoSismo(texto) {
  estadoSismoEl.textContent = texto;
}

function setEstadoSismoIa(texto) {
  estadoSismoIaEl.textContent = texto;
}

function setActiveTab(tab) {
  const showAvisos = tab === "avisos";
  tabAvisosEl.classList.toggle("tab-button-active", showAvisos);
  tabSismosEl.classList.toggle("tab-button-active", !showAvisos);
  panelAvisosEl.classList.toggle("tab-panel-active", showAvisos);
  panelSismosEl.classList.toggle("tab-panel-active", !showAvisos);
}

function setLoadingRedaccion(isLoading) {
  loadingRedaccion = Boolean(isLoading);
  btnRedactar.disabled = loadingRedaccion;
  btnRedactar.textContent = loadingRedaccion ? "Generando..." : "Generar titular";
  loadingRedaccionEl.classList.toggle("loading-hidden", !loadingRedaccion);
}

function setLoadingSismo(isLoading) {
  loadingSismo = Boolean(isLoading);
  btnSismoEl.disabled = loadingSismo;
  btnSismoEl.textContent = loadingSismo ? "Consultando..." : "Generar titular de sismo";
  loadingSismoEl.classList.toggle("loading-hidden", !loadingSismo);
}

function setLoadingSismoIa(isLoading) {
  loadingSismoIa = Boolean(isLoading);
  btnZeroShotEl.disabled = loadingSismoIa;
  btnOneShotEl.disabled = loadingSismoIa;
  btnFewShotEl.disabled = loadingSismoIa;
  loadingSismoIaEl.classList.toggle("loading-hidden", !loadingSismoIa);
}

function renderPromptResult(type, prompt, parrafo) {
  const promptMap = {
    "zero-shot": promptZeroShotEl,
    "one-shot": promptOneShotEl,
    "few-shot": promptFewShotEl
  };
  const resultMap = {
    "zero-shot": resultadoZeroShotEl,
    "one-shot": resultadoOneShotEl,
    "few-shot": resultadoFewShotEl
  };

  if (promptMap[type]) {
    promptMap[type].textContent = prompt;
  }
  if (resultMap[type]) {
    resultMap[type].textContent = parrafo;
  }
}

function renderAvisos(avisos) {
  avisosContainer.innerHTML = "";

  if (!avisos.length) {
    avisosContainer.textContent = "No se encontraron avisos.";
    return;
  }

  const fragment = document.createDocumentFragment();

  avisos.forEach((aviso, index) => {
    const div = document.createElement("div");
    div.className = "aviso";

    const checked = index === 0 ? "checked" : "";

    div.innerHTML = `
      <label>
        <input type="radio" name="aviso" value="${aviso.urlDetalle}" ${checked} />
        <strong>${aviso.titulo}</strong>
      </label>
      <div class="meta">
        Aviso ${aviso.avisoTexto} | Nivel: ${aviso.nivel} | Emision: ${aviso.fechaEmision}
      </div>
      <div class="meta">
        Enlace fuente: <a href="${aviso.urlDetalle}" target="_blank" rel="noopener noreferrer">ver detalle en SENAMHI</a>
      </div>
    `;

    fragment.appendChild(div);
  });

  avisosContainer.appendChild(fragment);
}

function getSelectedAvisoUrl() {
  const selected = document.querySelector('input[name="aviso"]:checked');
  return selected ? selected.value : "";
}

async function cargarAvisos() {
  try {
    setEstado("Consultando avisos de SENAMHI...");
    const limit = Number(limitInput.value) || 10;
    const params = new URLSearchParams({ limit: String(limit) });

    const response = await fetch(`/api/avisos?${params.toString()}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "No se pudo cargar avisos");
    }

    renderAvisos(data.avisos || []);
    fuenteScrapingEl.href = data.fuente || "#";
    fuenteScrapingEl.textContent = data.fuente || "No cargada";
    setEstado(`Se cargaron ${data.total} avisos.`);
  } catch (error) {
    setEstado(`Error: ${error.message}`);
  }
}

async function redactar() {
  if (loadingRedaccion) {
    return;
  }

  if (!aiConfigured) {
    setEstado("Falta OPENAI_API_KEY en .env. Configurala y reinicia el servidor.");
    return;
  }

  const avisoUrl = getSelectedAvisoUrl();
  if (!avisoUrl) {
    setEstado("Primero selecciona un aviso.");
    return;
  }

  setLoadingRedaccion(true);
  setEstado("Generando titular con OpenAI...");

  try {
    const response = await fetch("/api/redactar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ avisoUrl })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detalle || data.error || "Error al redactar");
    }

    titularEl.textContent = data.noticia.titular || "";
    fuenteRedaccionEl.href = data.fuente || "#";
    fuenteRedaccionEl.textContent = data.fuente || "No disponible";
    updateCounters(data.noticia.limites || { titular: 100 });
    setEstado("Titular generado correctamente.");
  } catch (error) {
    setEstado(`Error: ${error.message}`);
  } finally {
    setLoadingRedaccion(false);
  }
}

async function generarTitularSismo() {
  if (loadingSismo) {
    return;
  }

  setLoadingSismo(true);
  setEstadoSismo("Consultando ultimo sismo oficial...");

  try {
    const response = await fetch("/api/sismos/ultimo");
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detalle || data.error || "No se pudo consultar el ultimo sismo");
    }

    titularSismoEl.textContent = data.noticia?.titular || "";
    fuenteSismoEl.href = data.fuente || "#";
    fuenteSismoEl.textContent = data.fuente || "No cargada";
    detalleSismoEl.textContent = `Referencia: ${data.evento?.referencia || "No disponible"} | Magnitud: ${data.evento?.magnitud || ""} | Profundidad: ${data.evento?.profundidad || ""} km`;
    updateSismoCounter(data.noticia?.limites || { titular: 100 });
    setEstadoSismo("Titular de sismo generado correctamente.");
  } catch (error) {
    setEstadoSismo(`Error: ${error.message}`);
  } finally {
    setLoadingSismo(false);
  }
}

async function generarNoticiaSismoIA(promptType) {
  if (loadingSismoIa) {
    return;
  }

  if (!aiConfigured) {
    setEstadoSismoIa("Falta OPENAI_API_KEY en .env para ejecutar los ejemplos con IA.");
    return;
  }

  setLoadingSismoIa(true);
  setEstadoSismoIa(`Ejecutando ${promptType}...`);

  try {
    const response = await fetch("/api/sismos/redactar-ia", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ promptType })
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detalle || data.error || "No se pudo generar la noticia con IA");
    }

    fuenteSismoEl.href = data.fuente || "#";
    fuenteSismoEl.textContent = data.fuente || "No cargada";
    detalleSismoEl.textContent = `Referencia: ${data.evento?.referencia || "No disponible"} | Magnitud: ${data.evento?.magnitud || ""} | Profundidad: ${data.evento?.profundidad || ""} km`;
    renderPromptResult(data.resultado.tipoPrompt, data.resultado.prompt, data.resultado.parrafo);
    setEstadoSismoIa(`Resultado ${data.resultado.tipoPrompt} generado correctamente.`);
  } catch (error) {
    setEstadoSismoIa(`Error: ${error.message}`);
  } finally {
    setLoadingSismoIa(false);
  }
}

async function cargarConfig() {
  try {
    const response = await fetch("/api/config");
    const data = await response.json();
    aiConfigured = Boolean(data.aiConfigured);

    if (!aiConfigured) {
      setEstado("Aviso: falta OPENAI_API_KEY en .env. El scraping funciona, pero la redaccion IA no.");
      return;
    }

    setEstado(`OpenAI activo (${data.model}). Listo para redactar.`);
  } catch (_) {
    setEstado("No se pudo validar configuracion de OpenAI.");
  }
}

document.getElementById("btn-cargar").addEventListener("click", cargarAvisos);
document.getElementById("btn-redactar").addEventListener("click", redactar);
btnSismoEl.addEventListener("click", generarTitularSismo);
btnZeroShotEl.addEventListener("click", () => generarNoticiaSismoIA("zero-shot"));
btnOneShotEl.addEventListener("click", () => generarNoticiaSismoIA("one-shot"));
btnFewShotEl.addEventListener("click", () => generarNoticiaSismoIA("few-shot"));
tabAvisosEl.addEventListener("click", () => setActiveTab("avisos"));
tabSismosEl.addEventListener("click", () => setActiveTab("sismos"));

cargarConfig().finally(() => {
  cargarAvisos();
  updateCounters({ titular: 100 });
  updateSismoCounter({ titular: 100 });
  setActiveTab("avisos");
});
