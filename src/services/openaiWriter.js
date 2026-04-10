const OpenAI = require("openai");

function clampText(text, maxChars) {
  const value = (text || "").replace(/\s+/g, " ").trim();
  if (!maxChars || value.length <= maxChars) return value;

  const sliced = value.slice(0, maxChars);
  const cut = sliced.lastIndexOf(" ");
  if (cut > Math.floor(maxChars * 0.6)) {
    return sliced.slice(0, cut).trim();
  }
  return sliced.trim();
}

const TITULAR_MAX_CHARS = 100;
const EARTHQUAKE_PARAGRAPH_MAX_CHARS = 520;

function safeJsonParse(text) {
  const cleaned = (text || "").trim();
  if (!cleaned) return null;

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const match = cleaned.match(/```json\s*([\s\S]*?)```/i) || cleaned.match(/```\s*([\s\S]*?)```/i);
    if (!match) return null;
    try {
      return JSON.parse(match[1]);
    } catch (err) {
      return null;
    }
  }
}

function buildPrompt({ aviso }) {

  return [
    "Eres un periodista meteorologico peruano especializado en notas para prensa digital.",
    "Tu tarea es redactar un UNICO titular breve, claro y resumido para alertar a la poblacion.",
    "Usa solo la informacion entregada en la fuente oficial y no inventes datos.",
    "",
    "Devuelve EXCLUSIVAMENTE JSON valido con esta estructura:",
    "{",
    '  "titular": "string"',
    "}",
    "",
    "Reglas:",
    "1) Debe ser un titular periodistico en espanol.",
    "2) Debe ser resumido y entendible para publico general.",
    `3) Maximo ${TITULAR_MAX_CHARS} caracteres.`,
    "4) Debe incluir de forma explicita el evento (ejemplo: lluvia, viento, descenso de temperatura).",
    "5) Debe incluir la zona geografica donde aplica el aviso (ejemplo: sierra norte, selva, costa).",
    "6) Si hay nivel de peligro o fechas relevantes, incluyelas de forma breve.",
    "7) No agregues emojis ni hashtags.",
    "",
    "Fuente del aviso:",
    aviso.textoFuente
  ]
    .filter(Boolean)
    .join("\n");
}

async function generateNewsFromAviso({ aviso }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("Falta OPENAI_API_KEY en variables de entorno.");
  }

  const client = new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const prompt = buildPrompt({ aviso });
  const completion = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: "Responde siempre en JSON valido."
      },
      {
        role: "user",
        content: prompt
      }
    ]
  });

  const text = completion.choices?.[0]?.message?.content || "";

  const parsed = safeJsonParse(text);
  if (parsed) {
    const titular = clampText(parsed.titular || aviso.titulo, TITULAR_MAX_CHARS);

    return {
      titular,
      limites: {
        titular: TITULAR_MAX_CHARS
      }
    };
  }

  const titular = clampText(aviso.titulo, TITULAR_MAX_CHARS);

  return {
    titular,
    limites: {
      titular: TITULAR_MAX_CHARS
    }
  };
}

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("Falta OPENAI_API_KEY en variables de entorno.");
  }

  return new OpenAI({ apiKey });
}

function buildEarthquakePrompt(type, earthquake) {
  const source = earthquake.textoFuente;
  const baseInstruction = [
    "Eres un redactor periodistico didactico.",
    "Redacta un solo parrafo breve explicando Que, Cuando, Como y Donde del sismo en Peru.",
    "Usa solo los datos de la fuente oficial.",
    "Si un dato no esta disponible, omite ese detalle; no inventes nada.",
    `Limita el texto a ${EARTHQUAKE_PARAGRAPH_MAX_CHARS} caracteres como maximo.`,
    "Fuente oficial del sismo:",
    source
  ];

  if (type === "one-shot") {
    return {
      displayPrompt: [
        "Objetivo: redactar un parrafo informativo sobre un sismo usando solo datos oficiales.",
        "Instrucciones:",
        ...baseInstruction,
        "",
        "Ejemplo unico:",
        "Fuente ejemplo:",
        "Magnitud: 4,2\nFecha resumida: 2 de abril\nReferencia: cerca de Chancay, Lima\nProfundidad: 56 km",
        "Salida ejemplo:",
        "Un sismo de magnitud 4,2 ocurrio el 2 de abril cerca de Chancay, Lima, a 56 km de profundidad, segun la fuente oficial del IGP.",
        "",
        "Ahora redacta con la fuente real entregada."
      ].join("\n"),
      modelPrompt: [
        ...baseInstruction,
      "",
      "Ejemplo unico:",
      "Fuente ejemplo:",
      "Magnitud: 4,2\nFecha resumida: 2 de abril\nReferencia: cerca de Chancay, Lima\nProfundidad: 56 km",
        "Salida ejemplo: Un sismo de magnitud 4,2 ocurrio el 2 de abril cerca de Chancay, Lima, a 56 km de profundidad, segun la fuente oficial del IGP.",
      "",
      "Ahora redacta con la fuente real entregada."
      ].join("\n")
    };
  }

  if (type === "few-shot") {
    return {
      displayPrompt: [
        "Objetivo: redactar un parrafo informativo sobre un sismo usando solo datos oficiales.",
        "Instrucciones:",
        ...baseInstruction,
        "",
        "Ejemplos:",
        "Ejemplo 1 fuente:",
        "Magnitud: 5,0\nFecha resumida: 3 de mayo\nReferencia: al sur de Nazca, Ica\nProfundidad: 32 km",
        "Ejemplo 1 salida:",
        "Un sismo de magnitud 5,0 se registro el 3 de mayo al sur de Nazca, Ica, con una profundidad de 32 km, de acuerdo con el IGP.",
        "Ejemplo 2 fuente:",
        "Magnitud: 3,7\nFecha resumida: 9 de junio\nReferencia: cerca de Tarma, Junin\nProfundidad: 18 km",
        "Ejemplo 2 salida:",
        "Segun la fuente oficial, un sismo de magnitud 3,7 ocurrio el 9 de junio cerca de Tarma, Junin, a 18 km de profundidad.",
        "",
        "Ahora redacta con la fuente real entregada."
      ].join("\n"),
      modelPrompt: [
        ...baseInstruction,
      "",
      "Ejemplos:",
      "Ejemplo 1 fuente:",
      "Magnitud: 5,0\nFecha resumida: 3 de mayo\nReferencia: al sur de Nazca, Ica\nProfundidad: 32 km",
        "Ejemplo 1 salida: Un sismo de magnitud 5,0 se registro el 3 de mayo al sur de Nazca, Ica, con una profundidad de 32 km, de acuerdo con el IGP.",
      "Ejemplo 2 fuente:",
      "Magnitud: 3,7\nFecha resumida: 9 de junio\nReferencia: cerca de Tarma, Junin\nProfundidad: 18 km",
        "Ejemplo 2 salida: Segun la fuente oficial, un sismo de magnitud 3,7 ocurrio el 9 de junio cerca de Tarma, Junin, a 18 km de profundidad.",
      "",
      "Ahora redacta con la fuente real entregada."
      ].join("\n")
    };
  }

  return {
    displayPrompt: [
      "Objetivo: redactar un parrafo informativo sobre un sismo usando solo datos oficiales.",
      "Instrucciones:",
      ...baseInstruction,
      "",
      "Hazlo sin ejemplos previos."
    ].join("\n"),
    modelPrompt: [
      ...baseInstruction,
      "",
      "Hazlo sin ejemplos previos."
    ].join("\n")
  };
}

async function generateEarthquakeParagraphWithAI({ earthquake, promptType }) {
  const client = getOpenAIClient();
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const normalizedType = ["zero-shot", "one-shot", "few-shot"].includes(promptType) ? promptType : "zero-shot";
  const { displayPrompt, modelPrompt } = buildEarthquakePrompt(normalizedType, earthquake);

  const completion = await client.chat.completions.create({
    model,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: "Responde siempre en JSON valido con las claves parrafo y tipo_prompt. No inventes datos ni detalles no presentes en la fuente."
      },
      {
        role: "user",
        content: modelPrompt
      }
    ]
  });

  const text = completion.choices?.[0]?.message?.content || "";
  const parsed = safeJsonParse(text) || {};
  const parrafo = clampText(parsed.parrafo || "", EARTHQUAKE_PARAGRAPH_MAX_CHARS);

  return {
    tipoPrompt: normalizedType,
    prompt: displayPrompt,
    parrafo,
    limites: {
      parrafo: EARTHQUAKE_PARAGRAPH_MAX_CHARS
    }
  };
}

module.exports = {
  generateNewsFromAviso,
  generateEarthquakeParagraphWithAI
};
