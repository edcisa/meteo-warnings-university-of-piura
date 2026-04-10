require("dotenv").config();

const express = require("express");
const path = require("path");

const { getAvisos, getAvisoDetail, getDepartamentos, AVISO_LIST_URL } = require("./services/senamhiScraper");
const { getLatestEarthquake } = require("./services/earthquakeService");
const { generateNewsFromAviso, generateEarthquakeParagraphWithAI } = require("./services/openaiWriter");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/health", (_, res) => {
  res.json({ ok: true, now: new Date().toISOString() });
});

app.get("/api/config", (_, res) => {
  res.json({
    provider: "openai",
    aiConfigured: Boolean(process.env.OPENAI_API_KEY),
    model: process.env.OPENAI_MODEL || "gpt-4o-mini"
  });
});

app.get("/api/avisos", async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 12;
    const soloVigentes = String(req.query.soloVigentes || "true").toLowerCase() !== "false";
    const avisos = await getAvisos(limit, "", soloVigentes);
    res.json({
      fuente: AVISO_LIST_URL,
      departamento: "",
      soloVigentes,
      total: avisos.length,
      avisos
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/departamentos", async (_req, res, next) => {
  try {
    const departamentos = await getDepartamentos();
    res.json({
      total: departamentos.length,
      departamentos
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/aviso-detalle", async (req, res, next) => {
  try {
    const { avisoUrl } = req.body || {};
    if (!avisoUrl) {
      return res.status(400).json({ error: "Debes enviar avisoUrl" });
    }

    const detalle = await getAvisoDetail(avisoUrl);
    return res.json(detalle);
  } catch (error) {
    next(error);
  }
});

app.post("/api/redactar", async (req, res, next) => {
  try {
    const { avisoUrl } = req.body || {};
    if (!avisoUrl) {
      return res.status(400).json({ error: "Debes enviar avisoUrl" });
    }
    if (!process.env.OPENAI_API_KEY) {
      return res.status(400).json({
        error: "Configuracion incompleta",
        detalle: "Falta OPENAI_API_KEY en .env"
      });
    }

    const detalleAviso = await getAvisoDetail(avisoUrl);
    const noticia = await generateNewsFromAviso({
      aviso: detalleAviso
    });

    return res.json({
      fuente: detalleAviso.urlFuente,
      aviso: {
        titulo: detalleAviso.titulo,
        numero: detalleAviso.avisoNumero,
        nivel: detalleAviso.nivel,
        periodoVigencia: detalleAviso.periodoVigencia
      },
      noticia
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/sismos/ultimo", async (_req, res, next) => {
  try {
    const resultado = await getLatestEarthquake();
    res.json(resultado);
  } catch (error) {
    next(error);
  }
});

app.post("/api/sismos/redactar-ia", async (req, res, next) => {
  try {
    const { promptType } = req.body || {};
    if (!process.env.OPENAI_API_KEY) {
      return res.status(400).json({
        error: "Configuracion incompleta",
        detalle: "Falta OPENAI_API_KEY en .env"
      });
    }

    const earthquake = await getLatestEarthquake();
    const resultado = await generateEarthquakeParagraphWithAI({
      earthquake,
      promptType
    });

    res.json({
      fuente: earthquake.fuente,
      urlConsulta: earthquake.urlConsulta,
      evento: earthquake.evento,
      resultado
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    error: "Error interno al procesar la solicitud.",
    detalle: error.message
  });
});

app.listen(PORT, () => {
  console.log(`Servidor iniciado en http://localhost:${PORT}`);
});
