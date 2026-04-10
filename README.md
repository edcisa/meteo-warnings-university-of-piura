# Meteo Warnings University of Piura

Aplicación web en Node.js para apoyo a la cobertura periodística con fuentes oficiales de Perú.

La herramienta permite:

- consultar avisos meteorológicos vigentes del SENAMHI mediante web scraping,
- generar titulares periodísticos breves con OpenAI a partir del contenido oficial del aviso,
- consultar el último sismo reportado por el IGP,
- comparar ejemplos didácticos de prompting para redactar un texto breve sobre sismos.

## Marco institucional

Este desarrollo se ha realizado en el marco de un proyecto de cooperación entre la Universidad Carlos III de Madrid (UC3M) y la Universidad de Piura (UDEP), financiado por la UC3M.

## Requisitos

- Node.js 18 o superior
- una clave válida de OpenAI para las funciones con IA

## Instalación

```bash
npm install
```

## Configuración

1. Crea el archivo de entorno a partir del ejemplo:

```bash
cp .env.example .env
```

2. Define tu configuración en `.env`:

```env
PORT=3000
OPENAI_API_KEY=tu_api_key_aqui
OPENAI_MODEL=gpt-4o-mini
```

## Ejecución

Desarrollo:

```bash
npm run dev
```

Producción local:

```bash
npm start
```

La aplicación queda disponible en:

- http://localhost:3000

## Funcionalidades principales

### Avisos meteorológicos

- carga avisos vigentes desde SENAMHI,
- muestra el enlace de la fuente oficial,
- permite seleccionar un aviso concreto,
- genera un titular con límite de caracteres a partir del contenido oficial del aviso.

### Sismos en Perú

- consulta el último sismo desde la API pública oficial del IGP,
- genera un titular sin IA a partir de una plantilla fija,
- permite ejecutar ejemplos de zero-shot, one-shot y few-shot para fines didácticos.

## Endpoints principales

- `GET /api/health`: estado básico del servicio.
- `GET /api/config`: estado de la configuración de OpenAI.
- `GET /api/avisos?limit=10`: lista avisos vigentes del SENAMHI.
- `POST /api/aviso-detalle`: obtiene el detalle de un aviso concreto.
- `POST /api/redactar`: genera un titular a partir de un aviso meteorológico.
- `GET /api/sismos/ultimo`: obtiene el último sismo reportado por el IGP.
- `POST /api/sismos/redactar-ia`: genera un texto breve sobre sismos con prompting didáctico.

## Nota técnica

La parte de scraping depende de la estructura HTML publicada por SENAMHI. Si el sitio cambia su maquetación o sus selectores, será necesario actualizar el scraper.
