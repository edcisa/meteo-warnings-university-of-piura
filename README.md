# Redactor de noticias meteorologicas (Node.js + OpenAI)

Web en Node.js que:

- Extrae avisos meteorologicos desde SENAMHI mediante web scraping.
- Permite elegir un aviso y enviar su contenido a OpenAI.
- Redacta una noticia con estilo definido por prompt engineering.

## Requisitos

- Node.js 18+
- API key de OpenAI

## Instalacion

```bash
npm install
```

## Configuracion

1. Copia variables de entorno:

```bash
cp .env.example .env
```

2. Edita `.env` y coloca tu clave:

```env
OPENAI_API_KEY=tu_api_key_real
```

## Ejecutar en desarrollo

```bash
npm run dev
```

## Ejecutar en produccion

```bash
npm start
```

Abre en tu navegador:

- http://localhost:3000

## Endpoints

- `GET /api/avisos?limit=10`: lista avisos desde SENAMHI.
- `GET /api/avisos?limit=10&departamento=piura`: lista avisos y permite filtrar por departamento.
- `GET /api/departamentos`: devuelve departamentos disponibles segun SENAMHI.
- `POST /api/aviso-detalle`: obtiene detalle de un aviso.
- `POST /api/redactar`: redacta noticia con OpenAI.

### Ejemplo de `POST /api/redactar`

```json
{
  "avisoUrl": "https://www.senamhi.gob.pe/?p=aviso-meteorologico-vigente&a=2026&b=26782&c=00&d=SENA",
  "estiloPrompt": "Redacta con tono de alerta preventiva para publico general de Piura.",
  "formato": "tweet"
}
```

`formato` puede ser:

- `tweet`: salida equivalente a un tweet (maximo 280 caracteres).
- `corta`: noticia corta (1 o 2 parrafos breves).

## Nota legal y tecnica

Esta aplicacion depende de la estructura HTML de SENAMHI. Si SENAMHI cambia su maquetado, sera necesario ajustar selectores del scraper.
