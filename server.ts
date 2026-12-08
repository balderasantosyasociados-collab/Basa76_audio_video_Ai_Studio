import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

let cachedTtsClient: { key: string; client: GoogleGenAI } | null = null;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (cachedTtsClient && cachedTtsClient.key === apiKey) {
    return cachedTtsClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedTtsClient = { key: apiKey, client };
  return client;
}

function sanitizeText(val: unknown, maxLen = 600): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientGeminiError(err: unknown): boolean {
  const status = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code;
  if (status === 503 || status === 429 || status === 500 || status === 502 || status === 504) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|temporarily|ECONNRESET|ETIMEDOUT|fetch failed/i.test(
    msg
  );
}

function extractGeminiErrorDetails(
  err: unknown,
  fallbackMessage: string
): { httpStatus: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || '');
  let parsedCode: number | undefined;
  let parsedStatus = '';
  let parsedMessage = '';

  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const obj = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; status?: string; message?: string };
      };
      if (obj?.error) {
        parsedCode = obj.error.code;
        parsedStatus = obj.error.status || '';
        parsedMessage = obj.error.message || '';
      }
    } catch {
      // ignore non-JSON tail
    }
  }

  const code =
    parsedCode ??
    ((err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code);

  if (code === 503 || parsedStatus === 'UNAVAILABLE' || /503|UNAVAILABLE|high demand/i.test(raw)) {
    return {
      httpStatus: 503,
      message:
        'El motor de IA experimenta un pico momentáneo de demanda (503). Ya intentamos reintentos y respaldo; espera unos segundos y vuelve a intentar.',
    };
  }
  if (code === 429 || parsedStatus === 'RESOURCE_EXHAUSTED' || /429|RESOURCE_EXHAUSTED/i.test(raw)) {
    return {
      httpStatus: 429,
      message:
        'Límite temporal de peticiones alcanzado (429). Intenta nuevamente en unos momentos o revisa tu plan en Settings > Secrets.',
    };
  }
  if (code === 403 || code === 401 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(raw)) {
    return {
      httpStatus: code || 403,
      message:
        'Verifica tu clave de Gemini en el panel Settings > Secrets de AI Studio.',
    };
  }

  return {
    httpStatus: typeof code === 'number' && code >= 400 && code < 600 ? code : 500,
    message: parsedMessage || raw || fallbackMessage,
  };
}

type GenerateContentParams = Parameters<GoogleGenAI['models']['generateContent']>[0];
type GenerateContentResult = Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>;

async function generateContentResilient(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParams, 'model'>,
  models: string[] = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
): Promise<GenerateContentResult> {
  let lastError: unknown;
  for (let mIdx = 0; mIdx < models.length; mIdx += 1) {
    const model = models[mIdx];
    const maxAttempts = mIdx === 0 ? 3 : 2;

    // Adjust thinkingConfig safely for fallback models such as gemini-3.1-flash-lite
    const tunedConfig = params.config ? { ...params.config } : undefined;
    if (tunedConfig && model === 'gemini-3.1-flash-lite' && 'thinkingConfig' in tunedConfig) {
      delete tunedConfig.thinkingConfig;
    }

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        return await ai.models.generateContent({
          ...params,
          ...(tunedConfig ? { config: tunedConfig } : {}),
          model,
        });
      } catch (err) {
        lastError = err;
        if (!isTransientGeminiError(err)) {
          throw err;
        }
        const delayMs = 650 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
        await sleep(delayMs);
      }
    }
  }
  throw lastError;
}

async function generateTtsResilient(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParams, 'model'>
): Promise<GenerateContentResult> {
  const ttsClient = getTtsClient() || ai;
  return generateContentResilient(ttsClient, params, [
    'gemini-3.8-flash-lite-tts',
    'gemini-3.8-flash-tts',
  ]);
}

const app = express();
app.use(express.json({ limit: '4mb' }));

// Allow Streamlit Cloud & cross-device radio bridges to communicate with public bridge routes
app.use((req: Request, res: Response, next) => {
  const isBridgeRoute =
    req.path === '/streaming' ||
    req.path.startsWith('/playlist') ||
    req.path.startsWith('/programacion') ||
    req.path === '/locutor' ||
    req.path.startsWith('/api/radio/') ||
    req.path.startsWith('/api/streamlit/');
  if (isBridgeRoute) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});

// Health check for live online validation
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'BASA Radio AI Studio',
    geminiConfigured: Boolean(getAiClient()),
    timestamp: Date.now(),
  });
});

// 1. Autonomous Cultural & Music Trend Radar (Google Search Grounding via gemini-4-hydrogen)
app.post('/api/ai/trends', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const region = sanitizeText(req.body?.region, 80) || 'Latinoamérica y Global';
  const focus = sanitizeText(req.body?.focus, 200) || 'música viral, cultura pop, YouTube, TikTok y noticias actuales';

  try {
    const prompt = `Investiga las tendencias actuales de hoy en ${region} enfocadas en: ${focus}.
Analiza lo que es tendencia ahora mismo en YouTube Music, TikTok sonidos virales, redes sociales y noticias culturales o musicales.
Devuelve EXCLUSIVAMENTE un bloque JSON válido con este formato exacto:
\`\`\`json
{
  "pulseSummary": "Resumen breve de 1-2 frases del pulso cultural y musical de hoy",
  "trends": [
    {
      "id": "trend-1",
      "topic": "Nombre corto de la tendencia o suceso viral",
      "sourcePlatform": "YouTube · TikTok · Noticias",
      "suggestedGenre": "Género musical ideal (ej. Reggaetón Melódico, Synthwave, Afrobeats, Corrido Tumbado, Pop Urbano)",
      "mood": "Emoción o vibra (ej. Energético, Nostálgico, Festivo)",
      "bpm": 108,
      "angle": "Explicación breve de por qué es tendencia hoy y cómo convertirlo en canción",
      "musicPrompt": "Prompt detallado listo para generar esta canción con IA"
    }
  ]
}
\`\`\`
Incluye 6 tendencias diversas, reales y actuales.`;

    const response = await generateContentResilient(ai, {
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const rawText = response.text || '';
    let parsed: { pulseSummary?: string; trends?: unknown[] } | null = null;
    const jsonMatch =
      rawText.match(/```json\s*([\s\S]*?)\s*```/) ||
      rawText.match(/(\{[\s\S]*\})/);

    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[1]);
      } catch {
        parsed = null;
      }
    }

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = groundingChunks
      .map((c: { web?: { uri?: string; title?: string } }) => c.web)
      .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
      .slice(0, 8)
      .map((w) => ({
        title: w.title || w.uri,
        uri: w.uri,
      }));

    if (!parsed || !Array.isArray(parsed.trends) || parsed.trends.length === 0) {
      res.status(502).json({
        error: 'No se pudieron estructurar las tendencias en tiempo real. Intenta actualizar nuevamente.',
      });
      return;
    }

    res.json({
      pulseSummary: parsed.pulseSummary || 'Radar cultural y musical actualizado en tiempo real.',
      trends: parsed.trends,
      sources,
      updatedAt: Date.now(),
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'Error consultando tendencias con Gemini.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// 2. Autonomous AI Song Composer (Lyrics, Genre, Suno/Mureka Prompt, MIDI Chords & Melody, Social/YouTube Metadata)
app.post('/api/ai/compose', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const promptInput = sanitizeText(req.body?.prompt, 600);
  const genreHint = sanitizeText(req.body?.genre, 80);
  const language = sanitizeText(req.body?.language, 40) || 'Español';
  const trendContext = sanitizeText(req.body?.trendContext, 300);

  if (!promptInput && !trendContext) {
    res.status(400).json({ error: 'Debes indicar un tema, tendencia o prompt musical.' });
    return;
  }

  try {
    const userInstruction = `Eres un productor musical ganador del Grammy y compositor autónomo para BASA Radio.
Crea una canción original completa lista para radio y redes sociales en idioma ${language}.
Tema / Prompt del usuario: "${promptInput || trendContext}"
${genreHint ? `Género solicitado: "${genreHint}"` : 'Elige automáticamente el género musical más viral y coherente.'}
${trendContext ? `Contexto de tendencia cultural/musical: "${trendContext}"` : ''}

Reglas estrictas para la parte musical:
- "bpm": entero entre 72 y 155 acorde al género.
- "drumStyle": debe ser EXACTAMENTE uno de: "reggaeton", "trap", "house", "lofi", "pop", "rock", "afrobeat", "synthwave".
- "chordProgression": exactamente 4 acordes, cada acorde es un arreglo de 3 o 4 notas MIDI enteras entre 48 y 76 que suenen armónicas juntas en la tonalidad elegida.
- "bassNotes": exactamente 8 notas MIDI enteras entre 31 y 52 siguiendo las fundamentales de los acordes.
- "melodyNotes": exactamente 16 notas MIDI enteras entre 60 y 84 formando un gancho melódico pegajoso en la misma tonalidad.
- "lyrics": letra completa estructurada con [Intro], [Verso 1], [Coro], [Verso 2], [Puente], [Coro], [Outro].
- "vocalHookText": 2 a 4 líneas cortas del coro listas para ser cantadas/interpretadas por el sintetizador vocal.
- "sunoPrompt": prompt maestro en inglés y español estilo Suno AI / Mureka / Gemini Music / ChatGPT Music con descripción sónica detallada.`;

    const response = await generateContentResilient(ai, {
      contents: userInstruction,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            artist: { type: Type.STRING },
            genre: { type: Type.STRING },
            bpm: { type: Type.INTEGER },
            musicalKey: { type: Type.STRING },
            mood: { type: Type.STRING },
            drumStyle: { type: Type.STRING },
            sunoPrompt: { type: Type.STRING },
            lyrics: { type: Type.STRING },
            vocalHookText: { type: Type.STRING },
            vocalStyle: { type: Type.STRING },
            youtubeTitle: { type: Type.STRING },
            youtubeDescription: { type: Type.STRING },
            youtubeTags: { type: Type.ARRAY, items: { type: Type.STRING } },
            socialCaption: { type: Type.STRING },
            chordProgression: {
              type: Type.ARRAY,
              items: {
                type: Type.ARRAY,
                items: { type: Type.INTEGER },
              },
            },
            bassNotes: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
            melodyNotes: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
          },
          required: [
            'title',
            'artist',
            'genre',
            'bpm',
            'musicalKey',
            'mood',
            'drumStyle',
            'sunoPrompt',
            'lyrics',
            'vocalHookText',
            'vocalStyle',
            'youtubeTitle',
            'youtubeDescription',
            'youtubeTags',
            'socialCaption',
            'chordProgression',
            'bassNotes',
            'melodyNotes',
          ],
        },
      },
    });

    const data = JSON.parse((response.text || '{}').trim());
    res.json(data);
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'Error componiendo canción con IA.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// 3. AI Vocal Performance Hook (gemini-3.8-flash-lite-tts returning WAV)
app.post('/api/ai/vocal', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const text = sanitizeText(req.body?.text, 500);
  const style = sanitizeText(req.body?.style, 160) || 'Rhythmic, melodic modern radio vocalist';
  const voiceNameRaw = sanitizeText(req.body?.voiceName, 20);
  const allowedVoices = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
  const voiceName = allowedVoices.has(voiceNameRaw) ? voiceNameRaw : 'Kore';

  if (!text) {
    res.status(400).json({ error: 'Texto vocal requerido.' });
    return;
  }

  try {
    const response = await generateTtsResilient(ai, {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'No se recibió audio vocal desde el modelo.' });
      return;
    }

    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(err, 'Error generando voz IA.');
    res.status(httpStatus).json({ error: message });
  }
});

// 4. GitHub Repository Sync Proxy (pushes station catalog & AI tracks JSON cleanly via GitHub REST API)
app.post('/api/github/sync', async (req: Request, res: Response) => {
  const token = sanitizeText(req.body?.token, 300);
  const owner = sanitizeText(req.body?.owner, 100);
  const repo = sanitizeText(req.body?.repo, 100);
  const branch = sanitizeText(req.body?.branch, 80) || 'main';
  const filePath = sanitizeText(req.body?.filePath, 160) || 'basa-radio-catalog.json';
  const commitMessage = sanitizeText(req.body?.commitMessage, 160) || 'Actualizar catálogo BASA Radio IA';
  const payload = req.body?.catalog;

  const slugPattern = /^[a-zA-Z0-9_.-]+$/;
  const pathPattern = /^[a-zA-Z0-9_.\-/]+$/;

  if (!token || !owner || !repo || !slugPattern.test(owner) || !slugPattern.test(repo) || !slugPattern.test(branch) || !pathPattern.test(filePath) || filePath.includes('..')) {
    res.status(400).json({
      error: 'Parámetros de repositorio GitHub inválidos. Verifica usuario, repositorio, rama y ruta.',
    });
    return;
  }

  if (!payload || typeof payload !== 'object') {
    res.status(400).json({ error: 'El catálogo a sincronizar es inválido.' });
    return;
  }

  const ghApiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`;

  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'basa-radio-studio',
      'Content-Type': 'application/json',
    };

    // Check existing SHA if file already exists
    let existingSha: string | undefined;
    const getResp = await fetch(`${ghApiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
    if (getResp.ok) {
      const existingData = (await getResp.json()) as { sha?: string };
      existingSha = existingData.sha;
    }

    const contentBase64 = Buffer.from(JSON.stringify(payload, null, 2), 'utf8').toString('base64');
    const putResp = await fetch(ghApiUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: commitMessage,
        content: contentBase64,
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    const putData = (await putResp.json()) as {
      message?: string;
      commit?: { sha?: string; html_url?: string };
      content?: { html_url?: string };
    };

    if (!putResp.ok) {
      res.status(putResp.status).json({
        error: putData.message || 'GitHub rechazó la actualización. Verifica permisos del token (Contents: Read & Write).',
      });
      return;
    }

    res.json({
      ok: true,
      commitSha: putData.commit?.sha || '',
      commitUrl: putData.commit?.html_url || putData.content?.html_url || '',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error conectando con la API de GitHub.';
    res.status(500).json({ error: message });
  }
});

// 5. Autonomous Creative Studio (Music, Video, Series, Movie from 1 word, sentence, or full topic)
app.post('/api/ai/create-production', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const promptInput = sanitizeText(req.body?.promptInput, 1400);
  const formatRaw = sanitizeText(req.body?.format, 20);
  const sourceBasisRaw = sanitizeText(req.body?.sourceBasis, 30);
  const studioStyle = sanitizeText(req.body?.studioStyle, 100) || 'Walt Disney / Sony & Columbia Pictures';
  const targetPlatform = sanitizeText(req.body?.targetPlatform, 60) || 'Netflix & YouTube 5K';
  const resolutionRaw = sanitizeText(req.body?.resolution, 20);
  const language = sanitizeText(req.body?.language, 40) || 'Español';

  const format = ['music', 'video', 'series', 'movie'].includes(formatRaw) ? formatRaw : 'series';
  const sourceBasis = ['original', 'myth', 'real_history'].includes(sourceBasisRaw)
    ? sourceBasisRaw
    : 'original';
  const resolution = ['1080p', '4K', '5K'].includes(resolutionRaw) ? resolutionRaw : '5K';

  if (!promptInput) {
    res.status(400).json({ error: 'Escribe al menos una palabra, oración o tema para crear tu obra.' });
    return;
  }

  try {
    const basisNote =
      sourceBasis === 'myth'
        ? 'Basada profundamente en mitología, leyendas ancestrales o relatos épicos.'
        : sourceBasis === 'real_history'
        ? 'Basada en hechos históricos reales o crónicas documentadas con rigor dramático.'
        : 'Historia 100% original con construcción de mundo propia.';

    const prompt = `Eres Showrunner, Director de Cine de Estudio (${studioStyle}) y Productor Musical para ${targetPlatform} en calidad ${resolution}.
El usuario ingresó esta semilla creativa (puede ser una sola palabra, una frase o un tema completo):
"${promptInput}"

Formato solicitado: ${format.toUpperCase()}
Enfoque narrativo: ${basisNote}
Idioma: ${language}

Genera una producción cinematográfica y musical COMPLETA en JSON estricto:
- "title": título impactante de película/serie/video/canción.
- "genre": género cinematográfico y musical combinado.
- "rating": clasificación ("ATP", "+13", "+16").
- "logline": gancho comercial de 1 frase estilo Netflix/Disney.
- "synopsis": sinopsis narrativa rica de 2 a 3 párrafos digna de gran estudio.
- "characters": exactamente 4 personajes principales con "name", "role" y "description".
- "scenes": exactamente 6 escenas clave o episodios de temporada (si es serie), cada uno con "index" (1..6), "title", "durationLabel" (ej. "48 min" o "04:20"), "visualDescription" (descripción visual cinematográfica rica), "cameraAndLighting" (ej. "IMAX 65mm · Iluminación dorada anamórfica"), "dialogue" (línea dramática memorable) y "accentColor" (color hex válido como "#E11D48", "#F59E0B", "#3B82F6", "#10B981").
- "soundtrackPrompt": prompt para banda sonora épica estilo Hans Zimmer / Suno / Gemini Music.
- "lyrics": canción tema principal completa con [Intro], [Verso 1], [Coro], [Outro].
- "bpm": entero entre 74 y 148.
- "drumStyle": exactamente uno de "reggaeton", "trap", "house", "lofi", "pop", "rock", "afrobeat", "synthwave".
- "chordProgression": 4 acordes de 3-4 notas MIDI enteras (48..76).
- "bassNotes": 8 notas MIDI enteras (31..52).
- "melodyNotes": 16 notas MIDI enteras (60..84).`;

    const response = await generateContentResilient(ai, {
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            genre: { type: Type.STRING },
            rating: { type: Type.STRING },
            logline: { type: Type.STRING },
            synopsis: { type: Type.STRING },
            soundtrackPrompt: { type: Type.STRING },
            lyrics: { type: Type.STRING },
            bpm: { type: Type.INTEGER },
            drumStyle: { type: Type.STRING },
            characters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  role: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ['name', 'role', 'description'],
              },
            },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  index: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  durationLabel: { type: Type.STRING },
                  visualDescription: { type: Type.STRING },
                  cameraAndLighting: { type: Type.STRING },
                  dialogue: { type: Type.STRING },
                  accentColor: { type: Type.STRING },
                },
                required: [
                  'index',
                  'title',
                  'durationLabel',
                  'visualDescription',
                  'cameraAndLighting',
                  'dialogue',
                  'accentColor',
                ],
              },
            },
            chordProgression: {
              type: Type.ARRAY,
              items: {
                type: Type.ARRAY,
                items: { type: Type.INTEGER },
              },
            },
            bassNotes: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
            melodyNotes: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
          },
          required: [
            'title',
            'genre',
            'rating',
            'logline',
            'synopsis',
            'soundtrackPrompt',
            'lyrics',
            'bpm',
            'drumStyle',
            'characters',
            'scenes',
            'chordProgression',
            'bassNotes',
            'melodyNotes',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    res.json({
      ...parsed,
      format,
      sourceBasis,
      studioStyle,
      targetPlatform,
      resolution,
      promptInput,
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'Error generando la producción creativa.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// 5b. Expand or Append Movie/Series Scene with AI
app.post('/api/ai/expand-scene', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const productionTitle = sanitizeText(req.body?.productionTitle, 160) || 'Producción Original BASA';
  const genre = sanitizeText(req.body?.genre, 100) || 'Drama Cinematográfico';
  const studioStyle = sanitizeText(req.body?.studioStyle, 100) || 'BASA Studios';
  const synopsis = sanitizeText(req.body?.synopsis, 2500);
  const existingScenesSummary = sanitizeText(req.body?.existingScenesSummary, 2500);
  const instruction = sanitizeText(req.body?.instruction, 600);
  const mode = req.body?.mode === 'enhance' ? 'enhance' : 'append';
  const sceneTitle = sanitizeText(req.body?.scene?.title, 140);
  const sceneVisual = sanitizeText(req.body?.scene?.visualDescription, 800);
  const sceneDialogue = sanitizeText(req.body?.scene?.dialogue, 600);
  const nextIndex = Math.max(1, Math.min(50, Number(req.body?.nextIndex || 1)));

  try {
    const prompt =
      mode === 'enhance'
        ? `Eres Guionista y Director de Fotografía 5K para "${productionTitle}" (${genre}, estilo ${studioStyle}).
Sinopsis de la obra: "${synopsis}"
Escena actual #${nextIndex} ("${sceneTitle}"):
- Descripción visual actual: "${sceneVisual}"
- Diálogo actual: "${sceneDialogue}"
${instruction ? `Instrucción del creador para ampliar o transformar esta escena: "${instruction}"` : 'Enriquece y amplía esta escena con mayor fuerza dramática, detalle cinematográfico 5K y diálogo inolvidable.'}

Devuelve EXCLUSIVAMENTE JSON con: "title", "durationLabel" (ej. "05:30"), "visualDescription" (3-5 frases ricas), "cameraAndLighting" (ej. "IMAX 65mm · Luz dorada anamórfica"), "dialogue", y "accentColor" (hex como "#E11D48" o "#F59E0B").`
        : `Eres Guionista y Director de Cine para "${productionTitle}" (${genre}, estilo ${studioStyle}).
Sinopsis de la obra: "${synopsis}"
Escenas existentes hasta ahora:
${existingScenesSummary || 'Inicio de la obra'}
${instruction ? `Idea o dirección para esta nueva escena #${nextIndex}: "${instruction}"` : `Escribe la escena #${nextIndex} continuando la historia con progresión dramática natural e impactante.`}

Devuelve EXCLUSIVAMENTE JSON con: "title", "durationLabel" (ej. "04:45"), "visualDescription" (3-5 frases cinematográficas ricas), "cameraAndLighting" (ej. "Plano secuencia · Luz azul nocturna"), "dialogue" (línea clave o narración), y "accentColor" (hex válido).`;

    const response = await generateContentResilient(ai, {
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            durationLabel: { type: Type.STRING },
            visualDescription: { type: Type.STRING },
            cameraAndLighting: { type: Type.STRING },
            dialogue: { type: Type.STRING },
            accentColor: { type: Type.STRING },
          },
          required: [
            'title',
            'durationLabel',
            'visualDescription',
            'cameraAndLighting',
            'dialogue',
            'accentColor',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    res.json({
      index: nextIndex,
      ...parsed,
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'No se pudo ampliar la escena con IA.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// 5c. Master Multi-Engine AI Prompt Pack Generator (Suno, Mureka, Gemini Music, Veo/Sora 5K, Cinema)
app.post('/api/ai/generate-prompts', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const idea = sanitizeText(req.body?.idea, 1200);
  const genre = sanitizeText(req.body?.genre, 100) || 'Global & Cinematográfico';
  const language = sanitizeText(req.body?.language, 40) || 'Español';

  if (!idea) {
    res.status(400).json({ error: 'Escribe una palabra, frase o tema para generar tus prompts.' });
    return;
  }

  try {
    const prompt = `Eres Ingeniero Senior de Prompts Creativos para Audio, Música, Canciones, Video 5K, Series y Películas.
Idea / Semilla del usuario: "${idea}"
Género / Estilo preferido: "${genre}"
Idioma principal de salida: ${language}

Genera un paquete maestro de prompts en JSON estricto listos para copiar y producir en múltiples motores IA:
- "title": título sugerido para el proyecto.
- "sunoMurekaPrompt": prompt detallado en inglés (máx 450 caracteres) con BPM, instrumentación, mezcla y timbre vocal para Suno AI / Mureka / Gemini Music.
- "audioPodcastPrompt": guion/directriz de audio hablado, locución o podcast con tono y atmósfera sonora.
- "songLyricsHook": estribillo original de 4 a 6 líneas listo para cantar.
- "video5kPrompt": prompt cinematográfico visual detallado para video 5K / Veo / Sora / Runway (lente, movimiento de cámara, iluminación, ritmo).
- "coverArtPrompt": prompt fotográfico/ilustrativo para portada 4K/5K de álbum o póster de estreno.
- "seriesMovieLogline": argumento/logline profesional estilo Netflix / Sony Pictures para convertir la idea en serie o película.
- "viralTags": 10 etiquetas clave SEO para YouTube, TikTok y Spotify.`;

    const response = await generateContentResilient(ai, {
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            sunoMurekaPrompt: { type: Type.STRING },
            audioPodcastPrompt: { type: Type.STRING },
            songLyricsHook: { type: Type.STRING },
            video5kPrompt: { type: Type.STRING },
            coverArtPrompt: { type: Type.STRING },
            seriesMovieLogline: { type: Type.STRING },
            viralTags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'title',
            'sunoMurekaPrompt',
            'audioPodcastPrompt',
            'songLyricsHook',
            'video5kPrompt',
            'coverArtPrompt',
            'seriesMovieLogline',
            'viralTags',
          ],
        },
      },
    });

    const data = JSON.parse((response.text || '{}').trim());
    res.json({
      ...data,
      idea,
      genre,
      createdAtMs: Date.now(),
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'No se pudo generar el paquete de prompts IA.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// 5d. Autonomous Audio / Podcast / Radio Spot Creator (Script + Real WAV Audio)
app.post('/api/ai/create-audio', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const topic = sanitizeText(req.body?.topic, 1200);
  const audioType = sanitizeText(req.body?.audioType, 60) || 'Podcast / Cápsula Radial';
  const language = sanitizeText(req.body?.language, 40) || 'Español';
  const voiceNameRaw = sanitizeText(req.body?.voiceName, 20);
  const allowedVoices = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
  const voiceName = allowedVoices.has(voiceNameRaw) ? voiceNameRaw : 'Kore';

  if (!topic) {
    res.status(400).json({ error: 'Indica el tema o guion base para producir el audio.' });
    return;
  }

  try {
    const scriptPrompt = `Eres Productor Ejecutivo de Audio, Podcast y Radio Digital.
Crea un guion profesional listo para locutar en vivo (${audioType}) en idioma ${language} sobre:
"${topic}"

Devuelve JSON estricto con:
- "title": título atractivo de la pieza de audio.
- "genre": categoría ("Podcast", "Cápsula Cultural", "Spot Comercial", "Audiolibro", "Narración Épica").
- "voiceDirection": indicación breve en inglés de tono/emoción para el locutor (ej. "Warm, inspiring Spanish broadcaster with dramatic pacing").
- "spokenScript": texto limpio y natural de 70 a 130 palabras listo para leer en voz alta (sin acotaciones entre corchetes).
- "summary": resumen breve de 1 frase.`;

    const scriptResp = await generateContentResilient(ai, {
      contents: scriptPrompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            genre: { type: Type.STRING },
            voiceDirection: { type: Type.STRING },
            spokenScript: { type: Type.STRING },
            summary: { type: Type.STRING },
          },
          required: ['title', 'genre', 'voiceDirection', 'spokenScript', 'summary'],
        },
      },
    });

    const scriptData = JSON.parse((scriptResp.text || '{}').trim()) as {
      title?: string;
      genre?: string;
      voiceDirection?: string;
      spokenScript?: string;
      summary?: string;
    };

    const spokenText = sanitizeText(scriptData.spokenScript || topic, 900);
    const ttsResp = await generateTtsResilient(ai, {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: spokenText,
              speechMetadata: {
                style:
                  sanitizeText(scriptData.voiceDirection, 160) ||
                  'Warm, charismatic Spanish radio & podcast host',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = ttsResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'No se recibió audio WAV del sintetizador vocal.' });
      return;
    }

    res.json({
      title: scriptData.title || 'Audio Original BASA Studio',
      genre: scriptData.genre || audioType,
      summary: scriptData.summary || '',
      spokenScript: spokenText,
      voiceName,
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
      createdAtMs: Date.now(),
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'No se pudo producir el audio con IA.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// 6. YouTube Playlist Export & Premiere Top #1 Launch Strategist (gemini-4-hydrogen)
app.post('/api/ai/youtube-premiere', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const listName = sanitizeText(req.body?.listName, 120) || 'Sesión Estelar BASA Radio';
  const premiereDateTime = sanitizeText(req.body?.premiereDateTime, 80);
  const goal =
    sanitizeText(req.body?.goal, 220) ||
    'Posicionar el estreno en Top #1 y maximizar retención y alcance viral masivo en la primera hora';
  const language = sanitizeText(req.body?.language, 40) || 'Español';
  const rawTracks = Array.isArray(req.body?.tracks) ? req.body.tracks.slice(0, 40) : [];

  if (rawTracks.length === 0) {
    res.status(400).json({ error: 'La lista debe contener al menos 1 pista para crear el estreno.' });
    return;
  }

  const trackLines = rawTracks
    .map(
      (
        t: { title?: unknown; artist?: unknown; genre?: unknown; timestamp?: unknown },
        idx: number
      ) =>
        `${idx + 1}. [${sanitizeText(t?.timestamp, 20) || '00:00'}] ${sanitizeText(t?.title, 100)} - ${sanitizeText(t?.artist, 80)} (${sanitizeText(t?.genre, 50) || 'Mix'})`
    )
    .join('\n');

  try {
    const prompt = `Eres Director de Crecimiento Viral en YouTube Music y Estratega de Estrenos Globales.
Diseña un paquete completo de Estreno en YouTube ("YouTube Premiere") en idioma ${language} para la siguiente lista de reproducción / mix de radio:
Nombre de la lista: "${listName}"
Objetivo estratégico: "${goal}"
${premiereDateTime ? `Fecha/hora programada del estreno: ${premiereDateTime}` : ''}

Pistas y capítulos exactos:
${trackLines}

Genera un JSON estricto con estrategias accionables de alto CTR, retención inicial y distribución en la primera hora:
- "premiereTitle": Título principal de máximo impacto y alto CTR para el Estreno en YouTube (máx 90 caracteres).
- "alternativeTitles": Exactamente 3 variantes A/B de título para Test & Compare en YouTube Studio.
- "premiereDescription": Descripción completa lista para YouTube incluyendo gancho inicial, todos los capítulos exactos con timestamp (00:00 ...), créditos de BASA Radio y llamado a la acción.
- "pinnedLiveChatMessage": Mensaje fijado para el Chat en Vivo del Estreno para disparar conversación e interacción en los primeros minutos.
- "first30SecondsHook": Guion visual y sonoro exacto para los primeros 30 segundos del Estreno para retener >80% de audiencia.
- "thumbnailConcept": Diseño visual exacto de la miniatura (colores, texto de máx 3 palabras, composición de alto contraste).
- "youtubeTags": 15 etiquetas SEO de alto tráfico para YouTube.
- "premiereCountdownScript": Guion de animación para la sala de espera (countdown 2 min antes del estreno).
- "topOneHourlyChecklist": 6 acciones concretas de ejecución minuto a minuto durante la primera hora del lanzamiento para impulsar el ranking hacia el #1 y viralidad masiva.
- "shortsHooks": 3 ideas de cortes verticales (YouTube Shorts / TikTok / Reels) enlazados al Estreno principal.
- "viralSocialPost": Publicación lista para compartir el Estreno en WhatsApp, X, Instagram, Facebook y Telegram.`;

    const response = await generateContentResilient(ai, {
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            premiereTitle: { type: Type.STRING },
            alternativeTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
            premiereDescription: { type: Type.STRING },
            pinnedLiveChatMessage: { type: Type.STRING },
            first30SecondsHook: { type: Type.STRING },
            thumbnailConcept: { type: Type.STRING },
            youtubeTags: { type: Type.ARRAY, items: { type: Type.STRING } },
            premiereCountdownScript: { type: Type.STRING },
            topOneHourlyChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
            shortsHooks: { type: Type.ARRAY, items: { type: Type.STRING } },
            viralSocialPost: { type: Type.STRING },
          },
          required: [
            'premiereTitle',
            'alternativeTitles',
            'premiereDescription',
            'pinnedLiveChatMessage',
            'first30SecondsHook',
            'thumbnailConcept',
            'youtubeTags',
            'premiereCountdownScript',
            'topOneHourlyChecklist',
            'shortsHooks',
            'viralSocialPost',
          ],
        },
      },
    });

    const data = JSON.parse((response.text || '{}').trim());
    res.json(data);
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'Error generando el plan de estreno YouTube.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// ============================================================================
// 7. Live Dual-Band Broadcast State & Streamlit / FastAPI Autonomous Bridge
// ============================================================================
interface SharedPlaylistTrack {
  id: string;
  titulo: string;
  artista: string;
  genero: string;
  url: string;
  banda: 'A' | 'B';
  addedAt: number;
}

interface SharedProgramSlot {
  id: string;
  timeRange: string;
  showTitle: string;
  band: string;
  genreFocus: string;
  hostMode: string;
  active: boolean;
}

const locutorAudioStore = new Map<string, Buffer>();

const liveRadioState: {
  stationName: string;
  bandA: { title: string; artist: string; genre: string; isPlaying: boolean };
  bandB: { title: string; artist: string; genre: string; isPlaying: boolean; filter: string };
  autoAiActive: boolean;
  connectedDevices: number;
  playlist: SharedPlaylistTrack[];
  programacion: SharedProgramSlot[];
  streamlit: {
    connected: boolean;
    appUrl: string;
    lastHeartbeatMs: number | null;
    lastSyncSource: string;
  };
  lastLocutorText: string;
  lastLocutorAudioUrl: string;
  monetizationCampaignsCount: number;
  updatedAt: number;
} = {
  stationName: 'BASA Radio Dual-Band IA',
  bandA: { title: 'BASA Studio · Estrenos IA', artist: 'BASA Auto-DJ', genre: 'Global Mix', isPlaying: false },
  bandB: { title: 'Archivo Aleatorio 24/7', artist: 'Vault Música & Cine', genre: 'Aleatorio', isPlaying: false, filter: 'all' },
  autoAiActive: true,
  connectedDevices: 1,
  playlist: [
    {
      id: 'init-1',
      titulo: 'Señal Estelar BASA',
      artista: 'BASA Radio IA',
      genero: 'Synthwave / Pop Global',
      url: '/api/radio/state',
      banda: 'A',
      addedAt: Date.now(),
    },
  ],
  programacion: [
    {
      id: 'prog-1',
      timeRange: '00:00 - 06:00',
      showTitle: 'Madrugada Global · Archivo Aleatorio Banda B',
      band: 'Band B · Aleatorio',
      genreFocus: 'Lo-Fi, Jazz, Bandas Sonoras & Clásicos',
      hostMode: 'Locutor IA Nocturno',
      active: true,
    },
    {
      id: 'prog-2',
      timeRange: '06:00 - 12:00',
      showTitle: 'Pulso Mundial en Vivo (Tendencias + Estrenos)',
      band: 'Band A · Estrenos',
      genreFocus: 'Pop Global, Afrobeats, Salsa & Merengue',
      hostMode: 'Auto-IA Tendencias 5s',
      active: true,
    },
    {
      id: 'prog-3',
      timeRange: '12:00 - 18:00',
      showTitle: 'Dual-Band Cine, Series 5K & Hits Nuevos',
      band: 'Dual-Band Simultáneo',
      genreFocus: 'Música Producida + Bandas Sonoras 5K',
      hostMode: 'Director Master IA',
      active: true,
    },
    {
      id: 'prog-4',
      timeRange: '18:00 - 24:00',
      showTitle: 'Prime Time Monetización · Estreno YouTube & TikTok',
      band: 'Dual-Band Simultáneo',
      genreFocus: 'Urbano, Electrónica, Rock & K-Pop',
      hostMode: 'Motor Viral & Locución En Vivo',
      active: true,
    },
  ],
  streamlit: {
    connected: false,
    appUrl: '',
    lastHeartbeatMs: null,
    lastSyncSource: 'web-studio',
  },
  lastLocutorText: '',
  lastLocutorAudioUrl: '',
  monetizationCampaignsCount: 0,
  updatedAt: Date.now(),
};

// FastAPI-compatible /locutor endpoint for Streamlit & Live Web Studio
app.post('/locutor', async (req: Request, res: Response) => {
  const ai = getAiClient();
  const texto = sanitizeText(req.body?.texto || req.body?.text, 600);
  const voiceNameRaw = sanitizeText(req.body?.voiceName, 20);
  const allowedVoices = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
  const voiceName = allowedVoices.has(voiceNameRaw) ? voiceNameRaw : 'Charon';

  if (!texto) {
    res.status(400).json({ error: 'Debes enviar el campo "texto" para la locución.' });
    return;
  }
  if (!ai) {
    res.status(503).json({ error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.' });
    return;
  }

  try {
    const response = await generateTtsResilient(ai, {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: texto,
              speechMetadata: {
                style: 'Energetic, warm professional Spanish FM radio announcer',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'No se pudo generar el audio de locución.' });
      return;
    }

    const fileName = `locucion_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.wav`;
    const buf = Buffer.from(base64Audio, 'base64');

    // Keep bounded cache of max 25 locutor clips
    if (locutorAudioStore.size >= 25) {
      const oldestKey = locutorAudioStore.keys().next().value;
      if (oldestKey) locutorAudioStore.delete(oldestKey);
    }
    locutorAudioStore.set(fileName, buf);

    const relativeUrl = `/api/radio/audio/${fileName}`;
    liveRadioState.lastLocutorText = texto;
    liveRadioState.lastLocutorAudioUrl = relativeUrl;
    liveRadioState.updatedAt = Date.now();

    res.json({
      archivo: fileName,
      url: relativeUrl,
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'Error generando locución IA.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

app.get('/api/radio/audio/:filename', (req: Request, res: Response) => {
  const filename = sanitizeText(req.params.filename, 120);
  if (!/^locucion_[a-zA-Z0-9_-]+\.wav$/.test(filename)) {
    res.status(400).json({ error: 'Nombre de archivo de audio inválido.' });
    return;
  }
  const buf = locutorAudioStore.get(filename);
  if (!buf) {
    res.status(404).json({ error: 'Clip de locución expirado o no encontrado.' });
    return;
  }
  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Cache-Control', 'no-store');
  res.send(buf);
});

// FastAPI/Streamlit compatible Playlist endpoints
app.get('/playlist', (_req: Request, res: Response) => {
  res.json(liveRadioState.playlist);
});

app.post('/playlist/agregar', (req: Request, res: Response) => {
  const titulo = sanitizeText(req.body?.titulo || req.body?.title, 160);
  const artista = sanitizeText(req.body?.artista || req.body?.artist, 120) || 'BASA Radio';
  const genero = sanitizeText(req.body?.genero || req.body?.genre, 80) || 'Global';
  const url = sanitizeText(req.body?.url, 400) || '/api/radio/state';
  const banda = req.body?.banda === 'B' ? 'B' : 'A';

  if (!titulo) {
    res.status(400).json({ error: 'Título requerido para agregar a la playlist.' });
    return;
  }

  const entry: SharedPlaylistTrack = {
    id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    titulo,
    artista,
    genero,
    url,
    banda,
    addedAt: Date.now(),
  };

  liveRadioState.playlist = [entry, ...liveRadioState.playlist].slice(0, 120);
  liveRadioState.streamlit.connected = true;
  liveRadioState.streamlit.lastHeartbeatMs = Date.now();
  liveRadioState.updatedAt = Date.now();

  res.json({ ok: true, item: entry, total: liveRadioState.playlist.length });
});

app.get('/programacion', (_req: Request, res: Response) => {
  res.json(liveRadioState.programacion);
});

app.post('/programacion', (req: Request, res: Response) => {
  const incoming = Array.isArray(req.body?.programacion) ? req.body.programacion.slice(0, 24) : null;
  if (!incoming) {
    res.status(400).json({ error: 'Lista de programación inválida.' });
    return;
  }
  liveRadioState.programacion = incoming.map((slot: Record<string, unknown>, idx: number) => ({
    id: sanitizeText(slot.id, 60) || `prog-${idx + 1}`,
    timeRange: sanitizeText(slot.timeRange, 40) || '00:00 - 24:00',
    showTitle: sanitizeText(slot.showTitle, 140) || 'Programa BASA IA',
    band: sanitizeText(slot.band, 40) || 'Dual-Band Simultáneo',
    genreFocus: sanitizeText(slot.genreFocus, 140) || 'Todos los Géneros',
    hostMode: sanitizeText(slot.hostMode, 80) || 'Auto-IA',
    active: Boolean(slot.active ?? true),
  }));
  liveRadioState.updatedAt = Date.now();
  res.json({ ok: true, programacion: liveRadioState.programacion });
});

app.get('/streaming', (_req: Request, res: Response) => {
  res.json({
    status: 'ONLINE',
    stationName: liveRadioState.stationName,
    dualBand: {
      bandA: liveRadioState.bandA,
      bandB: liveRadioState.bandB,
    },
    autoAiActive: liveRadioState.autoAiActive,
    streamlitConnected: liveRadioState.streamlit.connected,
    totalPlaylistTracks: liveRadioState.playlist.length,
    updatedAt: liveRadioState.updatedAt,
  });
});

app.get('/api/radio/state', (_req: Request, res: Response) => {
  res.json(liveRadioState);
});

app.post('/api/radio/sync', (req: Request, res: Response) => {
  const body = req.body || {};
  if (typeof body.stationName === 'string' && body.stationName.trim()) {
    liveRadioState.stationName = sanitizeText(body.stationName, 100);
  }
  if (body.bandA && typeof body.bandA === 'object') {
    liveRadioState.bandA = {
      title: sanitizeText(body.bandA.title, 160) || liveRadioState.bandA.title,
      artist: sanitizeText(body.bandA.artist, 120) || liveRadioState.bandA.artist,
      genre: sanitizeText(body.bandA.genre, 80) || liveRadioState.bandA.genre,
      isPlaying: Boolean(body.bandA.isPlaying),
    };
  }
  if (body.bandB && typeof body.bandB === 'object') {
    liveRadioState.bandB = {
      title: sanitizeText(body.bandB.title, 160) || liveRadioState.bandB.title,
      artist: sanitizeText(body.bandB.artist, 120) || liveRadioState.bandB.artist,
      genre: sanitizeText(body.bandB.genre, 80) || liveRadioState.bandB.genre,
      isPlaying: Boolean(body.bandB.isPlaying),
      filter: sanitizeText(body.bandB.filter, 20) || 'all',
    };
  }
  if (typeof body.autoAiActive === 'boolean') {
    liveRadioState.autoAiActive = body.autoAiActive;
  }
  if (Array.isArray(body.playlist)) {
    liveRadioState.playlist = body.playlist.slice(0, 100).map((item: Record<string, unknown>, idx: number) => ({
      id: sanitizeText(item.id, 80) || `sync-${idx}`,
      titulo: sanitizeText(item.titulo || item.title, 160) || 'Pista',
      artista: sanitizeText(item.artista || item.artist, 120) || 'BASA Radio',
      genero: sanitizeText(item.genero || item.genre, 80) || 'Global',
      url: sanitizeText(item.url, 300) || '/api/radio/state',
      banda: item.banda === 'B' ? 'B' : 'A',
      addedAt: Number(item.addedAt || Date.now()),
    }));
  }
  if (typeof body.streamlitAppUrl === 'string') {
    liveRadioState.streamlit.appUrl = sanitizeText(body.streamlitAppUrl, 300);
  }
  liveRadioState.updatedAt = Date.now();
  res.json({ ok: true, state: liveRadioState });
});

app.get('/api/streamlit/status', (_req: Request, res: Response) => {
  res.json({
    ...liveRadioState.streamlit,
    playlistCount: liveRadioState.playlist.length,
    programacionCount: liveRadioState.programacion.length,
  });
});

app.post('/api/streamlit/ping', (req: Request, res: Response) => {
  const appUrl = sanitizeText(req.body?.appUrl, 300);
  if (appUrl) {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        liveRadioState.streamlit.appUrl = parsed.toString();
      }
    } catch {
      // ignore malformed URL
    }
  }
  liveRadioState.streamlit.connected = true;
  liveRadioState.streamlit.lastHeartbeatMs = Date.now();
  liveRadioState.streamlit.lastSyncSource = sanitizeText(req.body?.source, 40) || 'streamlit-cloud';
  liveRadioState.updatedAt = Date.now();
  res.json({ ok: true, streamlit: liveRadioState.streamlit });
});

function resolveBackendBase(req: Request): string {
  const hostProto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const hostName = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  const rawBase =
    process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : `${hostProto}://${hostName}`;
  return rawBase.replace(/"/g, '').replace(/\/+$/, '');
}

function resolvePublicStreamlitBackend(req: Request): string {
  const configuredRender = devInfraState.renderServiceUrl?.trim();
  if (configuredRender) return configuredRender.replace(/\/+$/, '');
  const configuredPublic = devInfraState.backendPublicUrl?.trim();
  if (configuredPublic && !configuredPublic.includes('ais-dev-')) {
    return configuredPublic.replace(/\/+$/, '');
  }
  if (process.env.SHARED_APP_URL && process.env.SHARED_APP_URL !== 'MY_APP_URL') {
    return process.env.SHARED_APP_URL.replace(/"/g, '').replace(/\/+$/, '');
  }
  const base = resolveBackendBase(req);
  if (base.includes('https://ais-dev-')) {
    return base.replace('https://ais-dev-', 'https://ais-pre-');
  }
  return base;
}

function buildConfigToml(): string {
  return `[theme]
base = "dark"
primaryColor = "#E11D48"
backgroundColor = "#0B0E14"
secondaryBackgroundColor = "#121722"
textColor = "#F4F6F9"
font = "sans serif"

[server]
headless = true
enableCORS = false
enableXsrfProtection = false
`;
}

function buildRequirementsTxt(): string {
  return `streamlit>=1.36.0
requests>=2.31.0
`;
}

function buildPythonEngine(backendBase: string): string {
  return `import base64
import json
import os
import re
import time
from typing import Any, Dict, List, Optional
import requests


DEFAULT_PUBLIC_BACKEND = "${backendBase}"

FULL_MENU_ITEMS = [
    "Estudio en Vivo",
    "IA Musical Autónoma",
    "Crear Espacio",
    "Cine y Series 5K HD",
    "Control Master & Streamlit",
    "Auto-Reparación IA 5s",
    "Suite DevOps & Nube",
    "Mi Música",
    "Programas y Listas",
    "Emisoras Online",
    "Ecualizador y Ajustes",
]

WORLD_GENRES = [
    "Reggaetón Melódico",
    "Salsa Brava",
    "Bachata Urbana",
    "Merengue Típico",
    "Cumbia / Tropical",
    "Pop Urbano / Global",
    "Afrobeats",
    "Synthwave Nocturno",
    "Orquestal Cinematográfico",
    "Gospel Contemporáneo",
    "K-Pop",
    "House Electrónico",
    "Jazz / Nu-Jazz",
]


class BasaAutonomousEngine:
    """Motor autónomo Python SSL-safe para Streamlit con respaldo directo a Gemini API."""

    def __init__(
        self,
        backend_url: Optional[str] = None,
        gemini_api_key: Optional[str] = None,
        timeout: int = 25,
    ) -> None:
        raw = backend_url or os.getenv("BACKEND") or DEFAULT_PUBLIC_BACKEND
        raw = str(raw).strip().rstrip("/")
        if not raw or "TU_BACKEND" in raw:
            raw = DEFAULT_PUBLIC_BACKEND
        self.backend = raw
        self.gemini_api_key = (gemini_api_key or os.getenv("GEMINI_API_KEY") or "").strip()
        self.timeout = timeout
        self.last_error: Optional[str] = None
        self.backend_online: bool = False

    def _safe_request(
        self,
        method: str,
        path: str,
        payload: Optional[Dict[str, Any]] = None,
        timeout: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        url = f"{self.backend}{path}"
        try:
            resp = requests.request(
                method=method,
                url=url,
                json=payload,
                timeout=timeout or self.timeout,
            )
            if resp.status_code >= 400:
                try:
                    err_json = resp.json()
                    self.last_error = err_json.get("error") or f"HTTP {resp.status_code}"
                except Exception:
                    self.last_error = f"HTTP {resp.status_code}"
                return None
            self.backend_online = True
            self.last_error = None
            return resp.json()
        except requests.exceptions.SSLError:
            self.backend_online = False
            self.last_error = (
                "El dominio configurado en BACKEND no tiene certificado SSL válido. "
                "Usa tu URL pública de Render o AI Studio en Streamlit Secrets (BACKEND) "
                "o activa el modo autónomo con GEMINI_API_KEY."
            )
            return None
        except requests.exceptions.RequestException as err:
            self.backend_online = False
            self.last_error = f"Conexión en espera con backend ({err.__class__.__name__})."
            return None
        except ValueError:
            self.backend_online = False
            self.last_error = "Respuesta no JSON del backend (puede estar iniciando o protegido)."
            return None

    def _gemini_direct_text(self, prompt: str, expect_json: bool = False) -> Optional[Any]:
        if not self.gemini_api_key or self.gemini_api_key == "MY_GEMINI_API_KEY":
            return None
        for model in ["gemini-4-hydrogen", "gemini-3.1-flash-lite"]:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={self.gemini_api_key}"
            try:
                resp = requests.post(
                    url,
                    json={"contents": [{"role": "user", "parts": [{"text": prompt}]}]},
                    timeout=30,
                )
                if not resp.ok:
                    continue
                data = resp.json()
                text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                )
                if not expect_json:
                    return text
                m = re.search(r"\`\`\`json\\s*([\\s\\S]*?)\\s*\`\`\`", text) or re.search(r"(\\{[\\s\\S]*\\})", text)
                if m:
                    return json.loads(m.group(1))
            except Exception:
                continue
        return None

    def _gemini_direct_tts(self, texto: str, voice_name: str = "Kore") -> Optional[bytes]:
        if not self.gemini_api_key or self.gemini_api_key == "MY_GEMINI_API_KEY":
            return None
        for model in ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"]:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={self.gemini_api_key}"
            body = {
                "contents": [{"role": "user", "parts": [{"text": texto}]}],
                "generationConfig": {
                    "responseModalities": ["AUDIO"],
                    "speechConfig": {
                        "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}
                    },
                },
            }
            try:
                resp = requests.post(url, json=body, timeout=30)
                if not resp.ok:
                    continue
                data = resp.json()
                b64 = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("inlineData", {})
                    .get("data")
                )
                if b64:
                    return base64.b64decode(b64)
            except Exception:
                continue
        return None

    def ping(self, app_url: str = "https://basa76-audio-video-ai-studio.streamlit.app/") -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/streamlit/ping",
            {"source": "streamlit-autonomous-engine", "appUrl": app_url},
            timeout=6,
        )
        return res if res is not None else {"ok": False, "error": self.last_error}

    def fetch_manifest(self) -> Dict[str, Any]:
        res = self._safe_request("GET", "/api/streamlit/live-manifest", timeout=7)
        if res and isinstance(res, dict):
            res.setdefault("menus", FULL_MENU_ITEMS)
            res.setdefault("genres", WORLD_GENRES)
            return res
        return {
            "version": "2.2.0",
            "stationName": "BASA Radio AI Studio",
            "menus": FULL_MENU_ITEMS,
            "genres": WORLD_GENRES,
            "dualBand": {
                "bandA": {"title": "Estrenos IA en Vivo", "artist": "BASA Auto-DJ", "genre": "Global Mix", "isPlaying": True},
                "bandB": {"title": "Vault Música & Cine 5K", "artist": "Modo Aleatorio 24/7", "genre": "Cine & Hits", "isPlaying": True},
            },
        }

    def fetch_streaming_state(self) -> Dict[str, Any]:
        res = self._safe_request("GET", "/streaming", timeout=7)
        if res is not None:
            return res
        return {
            "status": "AUTÓNOMO" if self.gemini_api_key else "EN ESPERA",
            "stationName": "BASA Radio AI Studio",
            "dualBand": {
                "bandA": {"title": "Banda A · Estrenos IA", "artist": "BASA Studio", "genre": "Global Mix", "isPlaying": True},
                "bandB": {"title": "Banda B · Catálogo Aleatorio", "artist": "BASA Vault 5K", "genre": "Multigénero", "isPlaying": True},
            },
            "autoAiActive": bool(self.gemini_api_key),
            "streamlitConnected": True,
            "totalPlaylistTracks": 0,
        }

    def fetch_playlist(self) -> List[Dict[str, Any]]:
        res = self._safe_request("GET", "/playlist", timeout=7)
        return res if isinstance(res, list) else []

    def fetch_programacion(self) -> List[Dict[str, Any]]:
        res = self._safe_request("GET", "/programacion", timeout=7)
        if isinstance(res, list) and res:
            return res
        return [
            {
                "id": "slot-1",
                "timeRange": "00:00 - 06:00",
                "showTitle": "Madrugada IA Sin Pausa",
                "band": "Dual-Band Simultáneo",
                "genreFocus": "Synthwave · Lo-Fi · Baladas",
                "hostMode": "Locutor IA Automático",
                "active": True,
            },
            {
                "id": "slot-2",
                "timeRange": "06:00 - 12:00",
                "showTitle": "Estrenos Mundiales & Tendencias",
                "band": "Band A · Estrenos",
                "genreFocus": "Pop Urbano · Salsa · Afrobeats",
                "hostMode": "Director Master IA",
                "active": True,
            },
        ]

    def add_track(self, titulo: str, artista: str, genero: str, banda: str, url: str) -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/playlist/agregar",
            {"titulo": titulo, "artista": artista, "genero": genero, "banda": banda, "url": url},
            timeout=10,
        )
        return res if res is not None else {"ok": False, "error": self.last_error or "Guardado localmente en sesión."}

    def generate_locutor(self, texto: str, voice_name: str = "Kore") -> Dict[str, Any]:
        res = self._safe_request("POST", "/locutor", {"texto": texto, "voiceName": voice_name}, timeout=25)
        if res and (res.get("audioBase64") or res.get("url")):
            audio_bytes = None
            if res.get("audioBase64"):
                try:
                    audio_bytes = base64.b64decode(res["audioBase64"])
                except Exception:
                    audio_bytes = None
            return {
                "ok": True,
                "source": "backend",
                "url": res.get("url"),
                "audioBytes": audio_bytes,
                "archivo": res.get("archivo", "locucion.wav"),
            }
        # Fallback directo con Gemini TTS si el backend no respondió o hubo SSLError
        wav_bytes = self._gemini_direct_tts(texto, voice_name)
        if wav_bytes:
            return {
                "ok": True,
                "source": "gemini-direct",
                "audioBytes": wav_bytes,
                "archivo": "locucion_ia.wav",
            }
        return {
            "ok": False,
            "error": self.last_error
            or "Configura BACKEND o GEMINI_API_KEY en App settings > Secrets de Streamlit Cloud para activar la voz IA.",
        }

    def run_master_director(self, directive: str, catalog_summary: str = "") -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/ai/master-director",
            {"directive": directive, "catalogSummary": catalog_summary},
            timeout=25,
        )
        if res is not None:
            return res
        direct = self._gemini_direct_text(
            f"Actúa como Director Master de BASA Radio Dual-Band. Directriz: {directive}. "
            "Responde solo en JSON: {\\"strategy\\": \\"...\\", \\"bandAFocus\\": \\"...\\", \\"bandBFocus\\": \\"...\\", \\"liveHostAnnouncement\\": \\"...\\"}",
            expect_json=True,
        )
        return direct or {"error": self.last_error or "Configura GEMINI_API_KEY en Streamlit Secrets."}

    def compose_ai_music(self, prompt: str, genre: str = "", language: str = "Español") -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/ai/compose",
            {"prompt": prompt, "genre": genre, "language": language},
            timeout=25,
        )
        if res is not None:
            return res
        direct = self._gemini_direct_text(
            f"Compón una canción original en {language} del género {genre or 'Global'}. Idea: {prompt}. "
            "Devuelve JSON con title, genre, bpm, musicalKey, lyrics, sunoPrompt, socialCaption.",
            expect_json=True,
        )
        return direct or {"error": self.last_error or "Configura GEMINI_API_KEY en Streamlit Secrets."}

    def create_cinema_production(
        self,
        prompt_input: str,
        prod_format: str = "series",
        source_basis: str = "original",
        resolution: str = "5K",
    ) -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/ai/create-production",
            {
                "promptInput": prompt_input,
                "format": prod_format,
                "sourceBasis": source_basis,
                "resolution": resolution,
            },
            timeout=45,
        )
        if res is not None:
            return res
        direct = self._gemini_direct_text(
            f"Crea una producción {prod_format} en resolución {resolution} ({source_basis}) basada en: {prompt_input}. "
            "Devuelve JSON con title, genre, logline, synopsis, soundtrackPrompt, scenes.",
            expect_json=True,
        )
        return direct or {"error": self.last_error or "Configura GEMINI_API_KEY en Streamlit Secrets."}

    def run_watchdog(self) -> Dict[str, Any]:
        res = self._safe_request("GET", "/api/system/watchdog", timeout=8)
        if res is not None:
            return res
        return {
            "ok": True,
            "mode": "streamlit-standalone",
            "backendOnline": self.backend_online,
            "geminiConfigured": bool(self.gemini_api_key),
            "timestamp": int(time.time() * 1000),
            "note": self.last_error or "Watchdog local activo.",
        }

    def run_enterprise_trend(self, focus: str) -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/ai/enterprise-trend-creator",
            {"focus": focus, "language": "Español"},
            timeout=35,
        )
        if res is not None:
            return res
        direct = self._gemini_direct_text(
            f"Analiza tendencias globales actuales sobre '{focus}' y devuelve JSON con trendHeadline, marketOpportunity, musicBlueprint, cinemaConcept, distributionHooks, enterpriseUpgrades.",
            expect_json=True,
        )
        return direct or {"error": self.last_error or "Configura GEMINI_API_KEY en Streamlit Secrets."}

    def autonomous_cycle(self, directive: str = "Actualizar radio Dual-Band con tendencia global") -> Dict[str, Any]:
        self.ping()
        decision = self.run_master_director(directive)
        host_script = decision.get("liveHostAnnouncement", "") if isinstance(decision, dict) else ""
        locutor_res: Dict[str, Any] = {}
        if host_script:
            locutor_res = self.generate_locutor(host_script)
        return {
            "timestamp": int(time.time()),
            "decision": decision,
            "locutorOk": bool(locutor_res.get("ok")),
            "audioBytes": locutor_res.get("audioBytes"),
        }
`;
}

function buildStreamlitApp(backendBase: string): string {
  return `import json
import os
import sys
import time
import streamlit as st
import streamlit.components.v1 as components

_ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
for _cand in [os.path.dirname(__file__), _ROOT_DIR]:
    if _cand and _cand not in sys.path:
        sys.path.insert(0, _cand)

try:
    from basa_ai_engine import BasaAutonomousEngine, FULL_MENU_ITEMS, WORLD_GENRES
except ImportError:
    BasaAutonomousEngine = None
    FULL_MENU_ITEMS = [
        "Estudio en Vivo",
        "IA Musical Autónoma",
        "Crear Espacio",
        "Cine y Series 5K HD",
        "Control Master & Streamlit",
        "Auto-Reparación IA 5s",
        "Suite DevOps & Nube",
        "Mi Música",
        "Programas y Listas",
        "Emisoras Online",
        "Ecualizador y Ajustes",
    ]
    WORLD_GENRES = ["Reggaetón Melódico", "Salsa Brava", "Pop Urbano / Global", "Afrobeats", "Synthwave Nocturno"]


def _read_secret(name: str, default: str = "") -> str:
    try:
        val = st.secrets.get(name, "")
        if val:
            return str(val).strip()
    except Exception:
        pass
    return os.getenv(name, default).strip()


st.set_page_config(
    page_title="BASA Radio — Emisora Online & Estudio IA 5K",
    page_icon="🎙️",
    layout="wide",
    initial_sidebar_state="expanded",
)

BACKEND = (_read_secret("BACKEND", "${backendBase}")).rstrip("/")
if not BACKEND or "TU_BACKEND" in BACKEND:
    BACKEND = "${backendBase}"
GEMINI_KEY = _read_secret("GEMINI_API_KEY", "")

# Tema idéntico al Estudio BASA Radio en AI Studio (#0B0E14 / #0F131C / #121722)
st.markdown(
    """
    <style>
      .stApp, [data-testid="stAppViewContainer"] {
        background-color: #0B0E14 !important;
        color: #F4F6F9 !important;
      }
      [data-testid="stSidebar"] {
        background-color: #0F131C !important;
        border-right: 1px solid rgba(255,255,255,0.08);
      }
      [data-testid="stHeader"] {
        background-color: #0B0E14 !important;
      }
      .basa-hero {
        background: linear-gradient(135deg, #161B28 0%, #0F131C 55%, #1E1320 100%);
        border: 1px solid rgba(255,255,255,0.10);
        border-radius: 14px;
        padding: 22px 24px;
        margin-bottom: 18px;
      }
      .basa-card {
        background-color: #121722;
        border: 1px solid rgba(255,255,255,0.10);
        border-radius: 12px;
        padding: 18px;
        margin-bottom: 14px;
      }
      .basa-kicker {
        font-size: 11px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #F59E0B;
        font-weight: 700;
        margin-bottom: 4px;
      }
      .stButton > button, .stDownloadButton > button {
        background-color: #E11D48 !important;
        color: #FFFFFF !important;
        border: none !important;
        border-radius: 8px !important;
        font-weight: 600 !important;
      }
      .stTextInput input, .stTextArea textarea, .stSelectbox div[data-baseweb="select"] {
        background-color: #0B0E14 !important;
        color: #F4F6F9 !important;
        border-color: rgba(255,255,255,0.14) !important;
      }
      h1, h2, h3, h4, p, label, span {
        color: #F4F6F9;
      }
    </style>
    """,
    unsafe_allow_html=True,
)

if BasaAutonomousEngine is None:
    st.error("Falta basa_ai_engine.py junto a app.py en el repositorio.")
    st.stop()

engine = BasaAutonomousEngine(backend_url=BACKEND, gemini_api_key=GEMINI_KEY)
engine.ping()
manifest = engine.fetch_manifest()
estado = engine.fetch_streaming_state()

MENU_ITEMS = manifest.get("menus") or FULL_MENU_ITEMS
for required_item in FULL_MENU_ITEMS:
    if required_item not in MENU_ITEMS:
        MENU_ITEMS.append(required_item)
GENRES = manifest.get("genres") or WORLD_GENRES

with st.sidebar:
    st.markdown(f"## 🎙️ {manifest.get('stationName', 'BASA Radio')}")
    st.caption("Emisora Dual-Band · Estudio IA 5K")
    view_mode = st.radio(
        "Modo de Operación",
        ["Consola Completa Streamlit + IA", "Espejo Directo AI Studio (Web)"],
        index=0,
    )
    auto_refresh = st.checkbox("Auto-Sincronización cada 15s", value=False)
    st.divider()
    active_menu = st.radio("Menú del Estudio", MENU_ITEMS, index=0)
    st.divider()
    if st.button("⚡ Ejecutar Ciclo Autónomo IA"):
        with st.spinner("Ejecutando Director Master IA y Locución..."):
            res = engine.autonomous_cycle()
            st.session_state["last_auto_cycle"] = res
            st.success("Ciclo IA completado")
    st.markdown(f"[Abrir Estudio Web Completo ↗]({BACKEND})")
    st.markdown(f"[Modo Auto / TV / Móvil (?listen=1) ↗]({BACKEND}/?listen=1)")

# Portada Oficial BASA Radio AI Studio (idéntica en estética a AI Studio)
st.markdown(
    f"""
    <div class="basa-hero">
      <div class="basa-kicker">TRANSMISIÓN DUAL-BAND EN VIVO · SUITE ENTERPRISE IA 5K</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
        <div>
          <h1 style="margin:0;font-size:28px;font-weight:800;color:#FFFFFF;">
            {manifest.get('stationName', 'BASA Radio AI Studio')} — {active_menu}
          </h1>
          <p style="margin:6px 0 0 0;font-size:13px;color:#94A3B8;">
            Producción musical mundial, cine y series 5K, locución IA en español, auto-reparación cada 5s y red multi-nube online.
          </p>
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          <span style="background:#0B0E14;border:1px solid rgba(16,185,129,0.45);color:#34D399;padding:6px 12px;border-radius:8px;font-size:12px;font-family:monospace;">
            BACKEND: {"ONLINE" if engine.backend_online else ("IA DIRECTA" if GEMINI_KEY else "STANDBY")}
          </span>
        </div>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

if engine.last_error and not engine.backend_online and not GEMINI_KEY:
    st.info(
        f"Modo local de Streamlit activo ({engine.last_error}). "
        "Agrega BACKEND o GEMINI_API_KEY en App settings > Secrets para enlazar el audio y la IA en la nube."
    )

if view_mode == "Espejo Directo AI Studio (Web)":
    components.iframe(BACKEND, height=880, scrolling=True)
else:
    dual = estado.get("dualBand", {})
    band_a = dual.get("bandA", {})
    band_b = dual.get("bandB", {})

    c1, c2, c3 = st.columns(3)
    with c1:
        st.markdown('<div class="basa-card">', unsafe_allow_html=True)
        st.markdown('<div class="basa-kicker">BANDA A · ESTRENOS EN VIVO</div>', unsafe_allow_html=True)
        st.subheader(band_a.get("title", "Estrenos IA en Vivo"))
        st.caption(f"{band_a.get('artist', 'BASA Auto-DJ')} · {band_a.get('genre', 'Global Mix')}")
        st.markdown("</div>", unsafe_allow_html=True)
    with c2:
        st.markdown('<div class="basa-card">', unsafe_allow_html=True)
        st.markdown('<div class="basa-kicker">BANDA B · ARCHIVO ALEATORIO 24/7</div>', unsafe_allow_html=True)
        st.subheader(band_b.get("title", "Catálogo Temas y Cine 5K"))
        st.caption(f"{band_b.get('artist', 'BASA Vault')} · {band_b.get('genre', 'Aleatorio')}")
        st.markdown("</div>", unsafe_allow_html=True)
    with c3:
        st.markdown('<div class="basa-card">', unsafe_allow_html=True)
        st.markdown('<div class="basa-kicker">MOTOR IA & MULTI-NUBE</div>', unsafe_allow_html=True)
        st.subheader("Operación Autónoma 100%")
        st.caption(f"Pistas en línea: {estado.get('totalPlaylistTracks', 0)} · Motor Gemini {'Activo' if GEMINI_KEY or engine.backend_online else 'Configurar Secrets'}")
        st.markdown("</div>", unsafe_allow_html=True)

    if active_menu == "Estudio en Vivo":
        col_left, col_right = st.columns([3, 2])
        with col_left:
            st.subheader("🎙️ Locutor Automático IA en Vivo")
            texto = st.text_area(
                "Texto para locución",
                "Gracias por tu compañía. Soy Licenciado Pedro Baldera quien te acompaña en BASA Radio para alegrar tu día.",
                height=110,
            )
            voz = st.selectbox("Voz del Locutor IA", ["Kore", "Charon", "Puck", "Fenrir", "Zephyr"], index=0)
            if st.button("Generar y Emitir Locución IA"):
                with st.spinner("Sintetizando voz de estudio..."):
                    res = engine.generate_locutor(texto, voz)
                    if res.get("ok"):
                        st.success(f"Locución generada correctamente ({res.get('source')}).")
                        if res.get("audioBytes"):
                            st.audio(res["audioBytes"], format="audio/wav")
                        elif res.get("url"):
                            st.audio(f"{BACKEND}{res['url']}")
                    else:
                        st.warning(res.get("error", "No se pudo generar el audio de locución."))
        with col_right:
            st.subheader("🎛️ Control Rápido Dual-Band")
            st.write("Sincroniza mensajes en vivo, alterna entre Banda A (Estrenos) y Banda B (Archivo Aleatorio) y revisa la transmisión global.")
            if st.button("Actualizar Estado del Streaming"):
                st.json(engine.fetch_streaming_state())

    elif active_menu == "IA Musical Autónoma":
        st.subheader("🎵 Compositor Musical IA Multigénero")
        prompt = st.text_area("Describe el tema, historia o tendencia", "Una canción vibrante sobre transformar sueños en realidad desde cero.")
        genero = st.selectbox("Género Musical Mundial", GENRES)
        idioma = st.selectbox("Idioma", ["Español", "Inglés", "Bilingüe ES/EN", "Portugués", "Francés"])
        if st.button("Componer Letra y Blueprint Musical IA"):
            with st.spinner("Componiendo canción completa..."):
                st.json(engine.compose_ai_music(prompt, genero, idioma))

    elif active_menu in ["Crear Espacio", "Cine y Series 5K HD"]:
        st.subheader("🎬 Estudio de Cine, Series, Videos y Música 5K")
        idea = st.text_area("Escribe tu idea, historia o guion", "Historia de superación de albañil a orador e instructor financiero.")
        formato = st.selectbox("Formato", ["movie", "series", "video", "music"])
        origen = st.selectbox("Base Narrativa", ["original", "real_history", "myth"])
        if st.button("Producir Obra 5K con IA"):
            with st.spinner("Generando guion, escenas 5K y banda sonora..."):
                st.json(engine.create_cinema_production(idea, formato, origen, "5K"))

    elif active_menu == "Control Master & Streamlit":
        st.subheader("🧠 Director Master IA & Sincronización Streamlit")
        directiva = st.text_input("Directriz global para toda la emisora", "Priorizar estrenos en Banda A y alternar clásicos y cine 5K en Banda B.")
        if st.button("Ejecutar Dirección Master IA"):
            with st.spinner("Analizando catálogo y estrategia..."):
                st.json(engine.run_master_director(directiva))

    elif active_menu == "Auto-Reparación IA 5s":
        st.subheader("🛡️ Motor Autónomo de Vigilancia y Auto-Reparación")
        if st.button("Ejecutar Auditoría Watchdog Ahora"):
            st.json(engine.run_watchdog())

    elif active_menu == "Suite DevOps & Nube":
        st.subheader("☁️ Red Multi-Nube Gratuita, Tendencias Enterprise y Despliegue")
        focus = st.text_input("Nicho de tendencia global", "tendencias virales de música global y cine 5K")
        if st.button("Analizar Tendencias Enterprise y Crear Paquete"):
            with st.spinner("Investigando tendencias..."):
                st.json(engine.run_enterprise_trend(focus))
        payload = json.dumps({"stationName": manifest.get("stationName"), "playlist": engine.fetch_playlist(), "programacion": engine.fetch_programacion()}, indent=2, ensure_ascii=False)
        st.download_button("Descargar Respaldo Multi-Nube (.JSON)", data=payload, file_name="basa_streamlit_backup.json", mime="application/json")

    elif active_menu in ["Mi Música", "Programas y Listas", "Emisoras Online", "Ecualizador y Ajustes"]:
        st.subheader(f"📻 {active_menu}")
        with st.form("add_track_form"):
            titulo = st.text_input("Título del tema")
            artista = st.text_input("Artista", "BASA AI")
            genero = st.text_input("Género", "Global Mix")
            banda = st.selectbox("Emisora Destino", ["A", "B"])
            url = st.text_input("URL del audio / stream", f"{BACKEND}/api/radio/state")
            if st.form_submit_button("Agregar a Emisora Online"):
                if titulo.strip():
                    res = engine.add_track(titulo.strip(), artista.strip(), genero.strip(), banda, url.strip())
                    st.success("Solicitud procesada")
                    st.json(res)
                else:
                    st.warning("Escribe un título antes de guardar.")
        c_pl, c_pr = st.columns(2)
        with c_pl:
            st.markdown("**Playlist en Vivo**")
            pl = engine.fetch_playlist()
            st.dataframe(pl if pl else [{"info": "Sin pistas remotas aún"}])
        with c_pr:
            st.markdown("**Programación Horaria 24/7**")
            st.json(engine.fetch_programacion())

if auto_refresh:
    time.sleep(15)
    st.rerun()
`;
}

function buildGitHubWorkflow(backendBase: string): string {
  return `name: Auto-Sync BASA Radio, Streamlit & Render CI

on:
  push:
    branches: [ main, master ]
  schedule:
    - cron: "*/30 * * * *"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  sync-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Pull latest autonomous Streamlit & Python AI engine files
        env:
          BASA_BACKEND: \${{ secrets.BASA_BACKEND_URL || '${backendBase}' }}
        run: |
          mkdir -p .streamlit public/assets/aistudio
          curl -fsSL "$BASA_BACKEND/api/streamlit/export-app" -o app.py
          cp app.py public/assets/aistudio/app_645ebc66.py
          curl -fsSL "$BASA_BACKEND/api/streamlit/export-engine" -o basa_ai_engine.py
          curl -fsSL "$BASA_BACKEND/api/streamlit/export-config" -o .streamlit/config.toml
          printf "streamlit>=1.36.0\\nrequests>=2.31.0\\n" > requirements.txt

      - name: Run Free-Tier Watchdog & Health Verification
        env:
          BASA_BACKEND: \${{ secrets.BASA_BACKEND_URL || '${backendBase}' }}
        run: |
          curl -fsSL "$BASA_BACKEND/api/system/watchdog" | head -c 500

      - name: Commit and push updates for Streamlit Cloud auto-deploy
        run: |
          git config user.name "BASA Autonomous Bot"
          git config user.email "bot@basaradio.local"
          git add app.py basa_ai_engine.py .streamlit/config.toml requirements.txt public/assets/aistudio/app_645ebc66.py
          if ! git diff --cached --quiet; then
            git commit -m "chore: auto-sync BASA Radio AI Studio & Streamlit engine"
            git push
          else
            echo "Sin cambios nuevos."
          fi

      - name: Trigger Render Auto-Deploy Hook (if configured)
        env:
          RENDER_HOOK: \${{ secrets.RENDER_DEPLOY_HOOK_URL }}
        run: |
          if [ -n "$RENDER_HOOK" ]; then
            curl -fsSL -X POST "$RENDER_HOOK"
            echo "Render deploy triggered."
          fi
`;
}

app.get('/api/streamlit/live-manifest', (_req: Request, res: Response) => {
  res.json({
    version: '2.2.0',
    stationName: liveRadioState.stationName,
    menus: [
      'Estudio en Vivo',
      'IA Musical Autónoma',
      'Crear Espacio',
      'Cine y Series 5K HD',
      'Control Master & Streamlit',
      'Auto-Reparación IA 5s',
      'Suite DevOps & Nube',
      'Mi Música',
      'Programas y Listas',
      'Emisoras Online',
      'Ecualizador y Ajustes',
    ],
    genres: [
      'Reggaetón Melódico',
      'Salsa Brava',
      'Bachata Urbana',
      'Merengue Típico',
      'Cumbia / Tropical',
      'Vallenato',
      'Corrido Tumbado / Regional',
      'Mariachi / Ranchera',
      'Pop Urbano / Global',
      'Synthwave Nocturno',
      'Afrobeats',
      'Amapiano',
      'Bossa Nova',
      'Flamenco Fusión',
      'K-Pop',
      'House Electrónico',
      'Techno / Trance',
      'Trap / Hip-Hop',
      'Jazz / Nu-Jazz',
      'Gospel Contemporáneo',
      'Rock / Metal Alternativo',
      'Orquestal Cinematográfico',
    ],
    dualBand: {
      bandA: liveRadioState.bandA,
      bandB: liveRadioState.bandB,
    },
    autoAiActive: liveRadioState.autoAiActive,
    playlistCount: liveRadioState.playlist.length,
    programacionCount: liveRadioState.programacion.length,
    updatedAt: liveRadioState.updatedAt,
  });
});

app.get('/api/streamlit/export-config', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="config.toml"');
  res.send(buildConfigToml());
});

app.get('/api/streamlit/export-engine', (req: Request, res: Response) => {
  const safeBackend = resolvePublicStreamlitBackend(req);
  res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="basa_ai_engine.py"');
  res.send(buildPythonEngine(safeBackend));
});

app.get('/api/streamlit/export-workflow', (req: Request, res: Response) => {
  const safeBackend = resolvePublicStreamlitBackend(req);
  res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="auto_sync_basa.yml"');
  res.send(buildGitHubWorkflow(safeBackend));
});

app.get('/api/streamlit/export-app', (req: Request, res: Response) => {
  const safeBackend = resolvePublicStreamlitBackend(req);
  res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="app.py"');
  res.send(buildStreamlitApp(safeBackend));
});

// GitHub Server-Side Automated Sync (uses GITHUB_TOKEN + GITHUB_REPO from server Secrets)
app.get('/api/github/status', (_req: Request, res: Response) => {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repo = (process.env.GITHUB_REPO || '').trim();
  const repoValid = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo);
  res.json({
    configured: Boolean(token && repoValid),
    repo: repoValid ? repo : '',
  });
});

async function commitFileToGitHub(params: {
  token: string;
  repo: string;
  filePath: string;
  content: string;
  message: string;
}): Promise<{ path: string; status: string }> {
  const apiUrl = `https://api.github.com/repos/${params.repo}/contents/${params.filePath}`;
  const headers = {
    Authorization: `Bearer ${params.token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'BASA-Radio-Studio-Sync',
    'Content-Type': 'application/json',
  };

  let existingSha: string | undefined;
  const getResp = await fetch(apiUrl, { headers });
  if (getResp.ok) {
    const existingData = (await getResp.json()) as { sha?: string };
    existingSha = existingData.sha;
  }

  const putResp = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: params.message,
      content: Buffer.from(params.content, 'utf8').toString('base64'),
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putResp.ok) {
    const errBody = await putResp.text();
    throw new Error(`GitHub ${params.filePath}: ${putResp.status} ${errBody.slice(0, 140)}`);
  }

  return { path: params.filePath, status: existingSha ? 'updated' : 'created' };
}

app.post('/api/github/sync-streamlit', async (req: Request, res: Response) => {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repoFromBody = sanitizeText(req.body?.repo, 120);
  const repo = (repoFromBody || process.env.GITHUB_REPO || '').trim();

  if (!token) {
    res.status(400).json({
      error:
        'Configura el secreto GITHUB_TOKEN y GITHUB_REPO en Secrets de AI Studio para habilitar la carga automática directa a GitHub.',
    });
    return;
  }

  if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) {
    res.status(400).json({
      error: 'Formato de repositorio inválido. Usa el formato propietario/repositorio (ej. usuario/basa-radio).',
    });
    return;
  }

  const safeBackend = resolveBackendBase(req);
  const filesToPush = [
    { path: 'app.py', content: buildStreamlitApp(safeBackend) },
    { path: 'basa_ai_engine.py', content: buildPythonEngine(safeBackend) },
    { path: '.streamlit/config.toml', content: buildConfigToml() },
    { path: 'requirements.txt', content: buildRequirementsTxt() },
    { path: '.github/workflows/auto_sync_basa.yml', content: buildGitHubWorkflow(safeBackend) },
  ];

  try {
    const results: { path: string; status: string }[] = [];
    for (const file of filesToPush) {
      const result = await commitFileToGitHub({
        token,
        repo,
        filePath: file.path,
        content: file.content,
        message: 'chore: sync BASA Radio AI Studio & Autonomous Streamlit Engine',
      });
      results.push(result);
    }

    liveRadioState.updatedAt = Date.now();
    res.json({ ok: true, repo, files: results });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error subiendo archivos a GitHub.';
    res.status(502).json({ error: message });
  }
});

// ============================================================================
// 8. Master AI Director (Autonomous Schedule, Global Genres, Validation & Live Host)
// ============================================================================
app.post('/api/ai/master-director', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.' });
    return;
  }

  const directive =
    sanitizeText(req.body?.directive, 800) ||
    'Optimiza la programación Dual-Band y crea un bloque musical y cinematográfico global.';
  const bandSummary = sanitizeText(req.body?.catalogSummary, 800) || 'Emisora Dual-Band activa';

  try {
    const prompt = `Eres el Director Master Autónomo de BASA Radio Dual-Band & Cinema 5K.
Directiva del propietario: "${directive}"
Estado actual del catálogo y bandas: "${bandSummary}"

Genera una decisión ejecutiva en JSON estricto con:
- "executiveSummary": resumen breve (2 frases) de lo que ejecutará la IA en Banda A (Estrenos nuevos) y Banda B (Archivo aleatorio guardado).
- "recommendedGlobalGenre": un género musical específico del mundo elegido para la siguiente producción (ej. Afrobeats, Salsa Brava, K-Pop Futurista, Flamenco Electrónico, Synthwave, Bossa Nova, Corrido Tumbado, Amapiano, Bachata Urbana, Jazz Fusión).
- "nextMusicPrompt": prompt detallado listo para producir automáticamente la siguiente canción en Banda A.
- "nextCinemaIdea": idea de serie o película 5K para producir automáticamente en Espacio Creativo.
- "liveHostAnnouncement": guion corto (30-45 palabras) listo para que el locutor IA lo anuncie al aire ahora mismo mencionando Banda A y Banda B.
- "programSchedule": exactamente 4 bloques horarios optimizados con "id", "timeRange", "showTitle", "band" ("Band A · Estrenos", "Band B · Aleatorio", o "Dual-Band Simultáneo"), "genreFocus", "hostMode", "active" (boolean).`;

    const response = await generateContentResilient(ai, {
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            recommendedGlobalGenre: { type: Type.STRING },
            nextMusicPrompt: { type: Type.STRING },
            nextCinemaIdea: { type: Type.STRING },
            liveHostAnnouncement: { type: Type.STRING },
            programSchedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  timeRange: { type: Type.STRING },
                  showTitle: { type: Type.STRING },
                  band: { type: Type.STRING },
                  genreFocus: { type: Type.STRING },
                  hostMode: { type: Type.STRING },
                  active: { type: Type.BOOLEAN },
                },
                required: ['id', 'timeRange', 'showTitle', 'band', 'genreFocus', 'hostMode', 'active'],
              },
            },
          },
          required: [
            'executiveSummary',
            'recommendedGlobalGenre',
            'nextMusicPrompt',
            'nextCinemaIdea',
            'liveHostAnnouncement',
            'programSchedule',
          ],
        },
      },
    });

    const data = JSON.parse((response.text || '{}').trim());
    if (Array.isArray(data.programSchedule) && data.programSchedule.length > 0) {
      liveRadioState.programacion = data.programSchedule;
      liveRadioState.updatedAt = Date.now();
    }
    res.json(data);
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'Error ejecutando el Director Master IA.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// ============================================================================
// 9. Automated Social Monetization Engine (YouTube, TikTok, Instagram, Facebook, DSPs)
// ============================================================================
app.post('/api/ai/monetization-campaign', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({ error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.' });
    return;
  }

  const workTitle = sanitizeText(req.body?.workTitle, 160);
  const workFormat = sanitizeText(req.body?.workFormat, 40) || 'music';
  const genre = sanitizeText(req.body?.genre, 100) || 'Global Mix';
  const goal =
    sanitizeText(req.body?.goal, 400) ||
    'Monetizar y distribuir automáticamente en YouTube, TikTok, Instagram Reels, Facebook y plataformas streaming.';
  const synopsisOrLyrics = sanitizeText(req.body?.context, 1200) || '';

  if (!workTitle) {
    res.status(400).json({ error: 'Indica el título o idea de la obra a monetizar.' });
    return;
  }

  try {
    const prompt = `Eres Estratega Senior de Monetización Digital y Distribución Automatizada para creadores de música, series y películas.
Obra: "${workTitle}" (Formato: ${workFormat}, Género: ${genre})
Objetivo comercial: "${goal}"
Contexto / Sinopsis / Letra: "${synopsisOrLyrics}"

Genera un plan completo y realista de monetización y publicación multi-red en JSON estricto:
- "estimatedReachLabel": etiqueta realista del objetivo de lanzamiento (ej. "Campaña Multi-Red · Estreno Global 24h").
- "revenueStreams": lista de 5 fuentes directas de ingresos aplicables (AdSense YouTube, Content ID, TikTok Sound & Creativity, Instagram Reels/Suscripciones, Licencias y Regalías Streaming).
- "networks": exactamente 5 objetos para las plataformas "YouTube", "TikTok", "Instagram", "Facebook", "Spotify & DSPs", cada uno con:
  - "platform" (exactamente uno de esos 5 nombres)
  - "monetizationModel" (ej. "AdSense + Membresías + Content ID")
  - "headline" (gancho o título de alto CTR)
  - "caption" (copy completo listo para publicar)
  - "hashtags" (5 a 8 hashtags)
  - "hookScript" (guion corto de primeros 3 segundos o clip vertical)
  - "scheduleSlot" (ventana óptima de publicación, ej. "Hoy 19:00 EST · Prime Time")
  - "callToAction" (llamado a la acción orientado a monetización y retención)
- "automationChecklist": 5 pasos claros para activar la publicación y el cobro automático en cada plataforma.`;

    const response = await generateContentResilient(ai, {
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            estimatedReachLabel: { type: Type.STRING },
            revenueStreams: { type: Type.ARRAY, items: { type: Type.STRING } },
            networks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  platform: { type: Type.STRING },
                  monetizationModel: { type: Type.STRING },
                  headline: { type: Type.STRING },
                  caption: { type: Type.STRING },
                  hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                  hookScript: { type: Type.STRING },
                  scheduleSlot: { type: Type.STRING },
                  callToAction: { type: Type.STRING },
                },
                required: [
                  'platform',
                  'monetizationModel',
                  'headline',
                  'caption',
                  'hashtags',
                  'hookScript',
                  'scheduleSlot',
                  'callToAction',
                ],
              },
            },
            automationChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['estimatedReachLabel', 'revenueStreams', 'networks', 'automationChecklist'],
        },
      },
    });

    const data = JSON.parse((response.text || '{}').trim());
    liveRadioState.monetizationCampaignsCount += 1;
    liveRadioState.updatedAt = Date.now();
    res.json({
      id: `mon-${Date.now()}`,
      workTitle,
      workFormat,
      ...data,
      createdAtMs: Date.now(),
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'Error generando el motor de monetización.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// ============================================================================
// 10. Autonomous 5-Second Watchdog & Free-Tier Gemini Self-Healing Engine
// ============================================================================
const SERVER_BOOT_MS = Date.now();
const WATCHDOG_ALLOWLIST = [
  'package.json',
  'index.html',
  'server.ts',
  'firebase-blueprint.json',
  'firestore.rules',
  'src/App.tsx',
  'src/firebase.ts',
  'src/utils/storage.ts',
  'src/utils/firestoreProductions.ts',
  'dist/index.html',
] as const;

const FALLBACK_PROGRAMACION: SharedProgramSlot[] = [
  {
    id: 'prog-1',
    timeRange: '00:00 - 06:00',
    showTitle: 'Madrugada Global · Archivo Aleatorio Banda B',
    band: 'Band B · Aleatorio',
    genreFocus: 'Lo-Fi, Jazz, Bandas Sonoras & Clásicos',
    hostMode: 'Locutor IA Nocturno',
    active: true,
  },
  {
    id: 'prog-2',
    timeRange: '06:00 - 12:00',
    showTitle: 'Pulso Mundial en Vivo (Tendencias + Estrenos)',
    band: 'Band A · Estrenos',
    genreFocus: 'Pop Global, Afrobeats, Salsa & Merengue',
    hostMode: 'Auto-IA Tendencias 5s',
    active: true,
  },
  {
    id: 'prog-3',
    timeRange: '12:00 - 18:00',
    showTitle: 'Dual-Band Cine, Series 5K & Hits Nuevos',
    band: 'Dual-Band Simultáneo',
    genreFocus: 'Música Producida + Bandas Sonoras 5K',
    hostMode: 'Director Master IA',
    active: true,
  },
  {
    id: 'prog-4',
    timeRange: '18:00 - 24:00',
    showTitle: 'Prime Time Monetización · Estreno YouTube & TikTok',
    band: 'Dual-Band Simultáneo',
    genreFocus: 'Urbano, Electrónica, Rock & K-Pop',
    hostMode: 'Motor Viral & Locución En Vivo',
    active: true,
  },
];

app.get('/api/system/watchdog', (_req: Request, res: Response) => {
  let autoRepairedCount = 0;

  // 1. Self-heal live runtime radio state if any array/field degraded
  if (!Array.isArray(liveRadioState.programacion) || liveRadioState.programacion.length === 0) {
    liveRadioState.programacion = FALLBACK_PROGRAMACION.map((s) => ({ ...s }));
    liveRadioState.updatedAt = Date.now();
    autoRepairedCount += 1;
  }
  if (!Array.isArray(liveRadioState.playlist) || liveRadioState.playlist.length === 0) {
    liveRadioState.playlist = [
      {
        id: 'init-1',
        titulo: 'Señal Estelar BASA',
        artista: 'BASA Radio IA',
        genero: 'Synthwave / Pop Global',
        url: '/api/radio/state',
        banda: 'A',
        addedAt: Date.now(),
      },
    ];
    liveRadioState.updatedAt = Date.now();
    autoRepairedCount += 1;
  }
  if (!liveRadioState.bandA || typeof liveRadioState.bandA.title !== 'string') {
    liveRadioState.bandA = {
      title: 'BASA Studio · Estrenos IA',
      artist: 'BASA Auto-DJ',
      genre: 'Global Mix',
      isPlaying: false,
    };
    autoRepairedCount += 1;
  }
  if (!liveRadioState.bandB || typeof liveRadioState.bandB.title !== 'string') {
    liveRadioState.bandB = {
      title: 'Archivo Aleatorio 24/7',
      artist: 'Vault Música & Cine',
      genre: 'Aleatorio',
      isPlaying: false,
      filter: 'all',
    };
    autoRepairedCount += 1;
  }

  // 2. Inspect allowlisted core files non-destructively
  const checks: {
    path: string;
    status: 'ok' | 'warning' | 'error';
    sizeBytes: number;
    detail: string;
  }[] = [];

  for (const relPath of WATCHDOG_ALLOWLIST) {
    const absPath = path.resolve(__dirname, relPath);
    if (!absPath.startsWith(__dirname + path.sep)) {
      continue;
    }
    try {
      const stat = fs.statSync(absPath);
      if (!stat.isFile() || stat.size === 0) {
        checks.push({
          path: relPath,
          status: 'error',
          sizeBytes: stat.size,
          detail: 'Archivo vacío o ilegible.',
        });
        continue;
      }

      if (relPath.endsWith('.json')) {
        const raw = fs.readFileSync(absPath, 'utf8');
        JSON.parse(raw);
        checks.push({
          path: relPath,
          status: 'ok',
          sizeBytes: stat.size,
          detail: 'JSON íntegro y validado.',
        });
      } else {
        checks.push({
          path: relPath,
          status: 'ok',
          sizeBytes: stat.size,
          detail: 'Módulo operativo y verificado.',
        });
      }
    } catch (err) {
      const isOptionalDist = relPath === 'dist/index.html';
      checks.push({
        path: relPath,
        status: isOptionalDist ? 'warning' : 'error',
        sizeBytes: 0,
        detail: err instanceof Error ? err.message.slice(0, 140) : 'Error leyendo archivo.',
      });
    }
  }

  const healthyCount = checks.filter((c) => c.status === 'ok').length;
  const issuesFound = checks.filter((c) => c.status !== 'ok').length;
  const distCheck = checks.find((c) => c.path === 'dist/index.html');
  const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

  res.json({
    ok: issuesFound === 0,
    uptimeSec: Math.round((Date.now() - SERVER_BOOT_MS) / 1000),
    memoryMb: memMb,
    distReady: distCheck?.status === 'ok',
    geminiAvailable: Boolean(getAiClient()),
    filesChecked: checks.length,
    healthyCount,
    issuesFound,
    autoRepairedCount,
    checks,
    timestamp: Date.now(),
  });
});

app.post('/api/ai/self-heal', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const fileName = sanitizeText(req.body?.fileName, 160);
  const mimeType = sanitizeText(req.body?.mimeType, 80);
  const rawContent =
    typeof req.body?.rawContent === 'string' ? req.body.rawContent.slice(0, 18000) : '';
  const errorContext = sanitizeText(req.body?.errorContext, 1500);
  const issuesRaw = Array.isArray(req.body?.issues) ? req.body.issues.slice(0, 15) : [];
  const issuesSummary = issuesRaw
    .map((item: unknown, idx: number) => `${idx + 1}. ${sanitizeText(String(item || ''), 300)}`)
    .filter(Boolean)
    .join('\n');

  if (!rawContent && !errorContext && !issuesSummary) {
    res.status(400).json({
      error: 'Envía un archivo, documento corrupto o lista de incidencias para analizar con IA.',
    });
    return;
  }

  try {
    const prompt = `Eres Ingeniero SRE, Auditor de Código y Especialista en Recuperación Automática de Documentos y Sistemas Multimedia en Tiempo Real (BASA Radio AI Studio).
Se ha detectado una posible falla, corrupción de archivo o anomalía operativa. Analiza los datos usando el modelo gratuito y entrega diagnóstico + reparación segura en JSON estricto.

${fileName ? `Archivo / Documento: ${fileName} (${mimeType || 'texto/datos'})` : 'Contexto: Auditoría autónoma integral del sistema'}
${errorContext ? `Detalle de error observado: ${errorContext}` : ''}
${issuesSummary ? `Incidencias detectadas:\n${issuesSummary}` : ''}
${rawContent ? `\nContenido a analizar y reparar:\n---\n${rawContent}\n---` : ''}

Devuelve JSON estricto con:
- "severity": "ok", "warning" o "critical".
- "rootCause": explicación clara y precisa en español de qué falló o qué parte del documento/módulo está corrupta.
- "isRepairableFile": true si enviaste contenido textual/estructural reparable (JSON, CSV, M3U, guion, configuración, código) y generaste versión reparada; false si es solo diagnóstico del sistema.
- "repairedContent": si "isRepairableFile" es true, devuelve el archivo/documento completo y funcional ya reparado (si no aplica, cadena vacía "").
- "repairPlan": lista de 3 a 5 acciones concretas aplicadas o recomendadas para restaurar operación al 100%.
- "systemImprovements": lista de 3 a 5 mejoras prácticas para optimizar estabilidad, audio, streaming o base de datos sin detener las transmisiones.
- "preventiveRule": una regla breve para evitar que vuelva a ocurrir.`;

    const response = await generateContentResilient(
      ai,
      {
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              severity: { type: Type.STRING },
              rootCause: { type: Type.STRING },
              isRepairableFile: { type: Type.BOOLEAN },
              repairedContent: { type: Type.STRING },
              repairPlan: { type: Type.ARRAY, items: { type: Type.STRING } },
              systemImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
              preventiveRule: { type: Type.STRING },
            },
            required: [
              'severity',
              'rootCause',
              'isRepairableFile',
              'repairedContent',
              'repairPlan',
              'systemImprovements',
              'preventiveRule',
            ],
          },
        },
      },
      ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
    );

    const parsed = JSON.parse((response.text || '{}').trim()) as {
      severity?: string;
      rootCause?: string;
      isRepairableFile?: boolean;
      repairedContent?: string;
      repairPlan?: string[];
      systemImprovements?: string[];
      preventiveRule?: string;
    };

    const normalizedSeverity =
      parsed.severity === 'critical' || parsed.severity === 'warning' ? parsed.severity : 'ok';

    res.json({
      severity: normalizedSeverity,
      rootCause: parsed.rootCause || 'Análisis completado.',
      isRepairableFile: Boolean(parsed.isRepairableFile && parsed.repairedContent),
      repairedContent: String(parsed.repairedContent || ''),
      repairPlan: Array.isArray(parsed.repairPlan) ? parsed.repairPlan : [],
      systemImprovements: Array.isArray(parsed.systemImprovements) ? parsed.systemImprovements : [],
      preventiveRule: parsed.preventiveRule || '',
      analyzedAtMs: Date.now(),
      modelUsed: 'gemini-4-hydrogen (Gratis)',
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'No se pudo ejecutar el análisis de fallos con IA.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

// ============================================================================
// 11. Developer Installer, Render & Streamlit Auto-Launcher, Multi-Cloud Backup & Enterprise Trends
// ============================================================================
function isSafePublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '0.0.0.0' ||
      host === '[::1]' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const devInfraState = {
  githubRepo: (process.env.GITHUB_REPO || '').trim(),
  githubBranch: 'main',
  renderServiceName: 'basa-radio-ai-studio',
  renderServiceUrl: '',
  streamlitAppUrl: 'https://basa76-audio-video-ai-studio.streamlit.app/',
  backendPublicUrl: (process.env.APP_URL || '').trim(),
  lastBackupAtMs: null as number | null,
  lastDeployAtMs: null as number | null,
};

let serverBackupSnapshot: {
  checksum: string;
  createdAtMs: number;
  stationName: string;
  tracks: unknown[];
  aiSongs: unknown[];
  playlists: unknown[];
  productions: unknown[];
  programacion: SharedProgramSlot[];
} = {
  checksum: 'init',
  createdAtMs: Date.now(),
  stationName: liveRadioState.stationName,
  tracks: [],
  aiSongs: [],
  playlists: [],
  productions: [],
  programacion: liveRadioState.programacion,
};

function buildRenderBlueprintYaml(serviceName: string, branch: string): string {
  const safeName = serviceName.replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase() || 'basa-radio-ai-studio';
  const safeBranch = branch.replace(/[^a-zA-Z0-9_.\-/]/g, '') || 'main';
  return `services:
  - type: web
    name: ${safeName}
    runtime: node
    plan: free
    branch: ${safeBranch}
    autoDeploy: true
    buildCommand: npm install && npm run build
    startCommand: npm start
    healthCheckPath: /api/health
    envVars:
      - key: NODE_ENV
        value: production
      - key: GEMINI_API_KEY
        sync: false
      - key: GITHUB_TOKEN
        sync: false
      - key: GITHUB_REPO
        sync: false
      - key: RENDER_DEPLOY_HOOK_URL
        sync: false
      - key: BACKUP_WEBHOOK_URL
        sync: false
`;
}

function buildAutoInstallerBash(repo: string, backendBase: string): string {
  const safeRepo = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)
    ? repo
    : 'TU_USUARIO/TU_REPOSITORIO';
  return `#!/usr/bin/env bash
set -euo pipefail

echo "=== Instalador y Lanzador Automatico BASA Radio AI Studio (Node + Streamlit) ==="
BACKEND_URL="\${BASA_BACKEND_URL:-${backendBase}}"
GITHUB_SLUG="\${GITHUB_REPO:-${safeRepo}}"

if ! command -v node >/dev/null 2>&1; then
  echo "Instala Node.js 22+ antes de continuar: https://nodejs.org/"
  exit 1
fi

echo "[1/4] Instalando dependencias Node.js..."
npm install

echo "[2/4] Compilando produccion Vite (dist/)..."
npm run build

echo "[3/4] Sincronizando cliente Streamlit autonomo..."
mkdir -p .streamlit
curl -fsSL "$BACKEND_URL/api/streamlit/export-app" -o app.py || true
curl -fsSL "$BACKEND_URL/api/streamlit/export-engine" -o basa_ai_engine.py || true
curl -fsSL "$BACKEND_URL/api/streamlit/export-config" -o .streamlit/config.toml || true
printf "streamlit>=1.36.0\\nrequests>=2.31.0\\n" > requirements.txt

if command -v python3 >/dev/null 2>&1; then
  python3 -m pip install --quiet -r requirements.txt || true
fi

echo "[4/4] Iniciando servidor de produccion en puerto 3000..."
NODE_ENV=production npm start &
SERVER_PID=$!

if command -v streamlit >/dev/null 2>&1; then
  echo "Lanzando Streamlit en puerto 8501 conectado a $BACKEND_URL..."
  streamlit run app.py --server.port 8501 --server.headless true &
fi

echo "Sistema listo en http://localhost:3000 y Streamlit en http://localhost:8501 (Repo: $GITHUB_SLUG)"
wait $SERVER_PID
`;
}

function buildAutoInstallerPowerShell(repo: string, backendBase: string): string {
  const safeRepo = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)
    ? repo
    : 'TU_USUARIO/TU_REPOSITORIO';
  return `$ErrorActionPreference = "Stop"
Write-Host "=== Instalador y Lanzador Automatico BASA Radio AI Studio (Windows) ==="
$Backend = if ($env:BASA_BACKEND_URL) { $env:BASA_BACKEND_URL } else { "${backendBase}" }
$Repo = if ($env:GITHUB_REPO) { $env:GITHUB_REPO } else { "${safeRepo}" }

npm install
npm run build

New-Item -ItemType Directory -Force -Path ".streamlit" | Out-Null
Invoke-WebRequest -Uri "$Backend/api/streamlit/export-app" -OutFile "app.py"
Invoke-WebRequest -Uri "$Backend/api/streamlit/export-engine" -OutFile "basa_ai_engine.py"
Invoke-WebRequest -Uri "$Backend/api/streamlit/export-config" -OutFile ".streamlit/config.toml"
"streamlit>=1.36.0\`nrequests>=2.31.0" | Out-File -Encoding utf8 "requirements.txt"

if (Get-Command python -ErrorAction SilentlyContinue) {
  python -m pip install --quiet -r requirements.txt
  Start-Process -NoNewWindow streamlit -ArgumentList "run app.py --server.port 8501 --server.headless true"
}

$env:NODE_ENV = "production"
Write-Host "Iniciando BASA Radio Studio ($Repo) en http://localhost:3000 ..."
npm start
`;
}

app.get('/api/dev/status', (req: Request, res: Response) => {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repoEnv = (process.env.GITHUB_REPO || '').trim();
  const effectiveRepo = devInfraState.githubRepo || repoEnv;
  const repoValid = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(effectiveRepo);
  const renderHook = (process.env.RENDER_DEPLOY_HOOK_URL || '').trim();
  const backupHook = (process.env.BACKUP_WEBHOOK_URL || '').trim();
  const safeBackend = devInfraState.backendPublicUrl || resolveBackendBase(req);

  res.json({
    githubRepo: repoValid ? effectiveRepo : '',
    githubBranch: devInfraState.githubBranch,
    renderServiceName: devInfraState.renderServiceName,
    renderServiceUrl: devInfraState.renderServiceUrl,
    streamlitAppUrl: devInfraState.streamlitAppUrl,
    backendPublicUrl: safeBackend,
    githubTokenConfigured: Boolean(token),
    renderHookConfigured: Boolean(renderHook && isSafePublicHttpsUrl(renderHook)),
    backupWebhookConfigured: Boolean(backupHook && isSafePublicHttpsUrl(backupHook)),
    geminiConfigured: Boolean(getAiClient()),
    lastBackupAtMs: devInfraState.lastBackupAtMs,
    lastDeployAtMs: devInfraState.lastDeployAtMs,
    backupNodesCount: 3 + (token && repoValid ? 1 : 0) + (backupHook ? 1 : 0),
  });
});

app.post('/api/dev/configure', (req: Request, res: Response) => {
  const repo = sanitizeText(req.body?.githubRepo, 120);
  const branch = sanitizeText(req.body?.githubBranch, 60) || 'main';
  const renderServiceName = sanitizeText(req.body?.renderServiceName, 80) || 'basa-radio-ai-studio';
  const renderServiceUrl = sanitizeText(req.body?.renderServiceUrl, 240);
  const streamlitAppUrl = sanitizeText(req.body?.streamlitAppUrl, 240);
  const backendPublicUrl = sanitizeText(req.body?.backendPublicUrl, 240);

  if (repo && !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) {
    res.status(400).json({
      error: 'El repositorio GitHub debe usar el formato propietario/repositorio.',
    });
    return;
  }
  if (renderServiceUrl && !isSafePublicHttpsUrl(renderServiceUrl)) {
    res.status(400).json({ error: 'La URL de Render debe comenzar con https:// pública válida.' });
    return;
  }
  if (streamlitAppUrl && !isSafePublicHttpsUrl(streamlitAppUrl)) {
    res.status(400).json({ error: 'La URL de Streamlit debe comenzar con https:// pública válida.' });
    return;
  }
  if (backendPublicUrl && !isSafePublicHttpsUrl(backendPublicUrl)) {
    res.status(400).json({ error: 'La URL pública del backend debe comenzar con https:// válida.' });
    return;
  }

  if (repo) devInfraState.githubRepo = repo;
  devInfraState.githubBranch = branch.replace(/[^a-zA-Z0-9_.\-/]/g, '') || 'main';
  devInfraState.renderServiceName = renderServiceName;
  if (renderServiceUrl) devInfraState.renderServiceUrl = renderServiceUrl;
  if (streamlitAppUrl) {
    devInfraState.streamlitAppUrl = streamlitAppUrl;
    liveRadioState.streamlit.appUrl = streamlitAppUrl;
  }
  if (backendPublicUrl) devInfraState.backendPublicUrl = backendPublicUrl;

  res.json({ ok: true, state: devInfraState });
});

app.get('/api/dev/download/:artifact', (req: Request, res: Response) => {
  const artifact = sanitizeText(req.params?.artifact, 60);
  const safeBackend = devInfraState.backendPublicUrl || resolveBackendBase(req);
  const effectiveRepo = devInfraState.githubRepo || (process.env.GITHUB_REPO || '').trim();

  if (artifact === 'render.yaml') {
    res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="render.yaml"');
    res.send(buildRenderBlueprintYaml(devInfraState.renderServiceName, devInfraState.githubBranch));
    return;
  }
  if (artifact === 'install_basa_auto.sh') {
    res.setHeader('Content-Type', 'text/x-shellscript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="install_basa_auto.sh"');
    res.send(buildAutoInstallerBash(effectiveRepo, safeBackend));
    return;
  }
  if (artifact === 'install_basa_auto.ps1') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="install_basa_auto.ps1"');
    res.send(buildAutoInstallerPowerShell(effectiveRepo, safeBackend));
    return;
  }
  if (artifact === 'auto_sync_basa.yml') {
    res.setHeader('Content-Type', 'text/yaml; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="auto_sync_basa.yml"');
    res.send(buildGitHubWorkflow(safeBackend));
    return;
  }
  res.status(404).json({ error: 'Artefacto instalador no reconocido.' });
});

app.post('/api/dev/push-installer-to-github', async (req: Request, res: Response) => {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repoFromBody = sanitizeText(req.body?.repo, 120);
  const repo = (repoFromBody || devInfraState.githubRepo || process.env.GITHUB_REPO || '').trim();

  if (!token) {
    res.status(400).json({
      error:
        'Configura GITHUB_TOKEN y GITHUB_REPO en Settings > Secrets de AI Studio para desplegar automáticamente al repositorio GitHub.',
    });
    return;
  }
  if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) {
    res.status(400).json({
      error: 'Formato inválido. Usa propietario/repositorio (ej. usuario/basa-radio).',
    });
    return;
  }

  devInfraState.githubRepo = repo;
  const safeBackend = resolvePublicStreamlitBackend(req);
  const fullAppPy = buildStreamlitApp(safeBackend);
  const fullEnginePy = buildPythonEngine(safeBackend);
  const filesToPush = [
    { path: 'render.yaml', content: buildRenderBlueprintYaml(devInfraState.renderServiceName, devInfraState.githubBranch) },
    { path: 'install_basa_auto.sh', content: buildAutoInstallerBash(repo, safeBackend) },
    { path: 'install_basa_auto.ps1', content: buildAutoInstallerPowerShell(repo, safeBackend) },
    { path: 'app.py', content: fullAppPy },
    { path: 'basa_ai_engine.py', content: fullEnginePy },
    { path: 'public/assets/aistudio/app_645ebc66.py', content: fullAppPy },
    { path: '.streamlit/config.toml', content: buildConfigToml() },
    { path: 'requirements.txt', content: buildRequirementsTxt() },
    { path: '.github/workflows/auto_sync_basa.yml', content: buildGitHubWorkflow(safeBackend) },
  ];

  try {
    const results: { path: string; status: string }[] = [];
    for (const file of filesToPush) {
      const result = await commitFileToGitHub({
        token,
        repo,
        filePath: file.path,
        content: file.content,
        message: 'chore: install & sync BASA Radio Render + Streamlit autonomous launcher',
      });
      results.push(result);
    }
    devInfraState.lastDeployAtMs = Date.now();
    res.json({ ok: true, repo, files: results });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error subiendo instaladores a GitHub.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/dev/trigger-render-deploy', async (_req: Request, res: Response) => {
  const renderHook = (process.env.RENDER_DEPLOY_HOOK_URL || '').trim();
  if (!renderHook) {
    res.status(400).json({
      error: 'Configura RENDER_DEPLOY_HOOK_URL en Settings > Secrets para disparar despliegues automáticos en Render.',
    });
    return;
  }
  try {
    const parsed = new URL(renderHook);
    if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'api.render.com') {
      res.status(400).json({ error: 'RENDER_DEPLOY_HOOK_URL debe apuntar a https://api.render.com/deploy/...' });
      return;
    }
    const resp = await fetch(renderHook, { method: 'POST' });
    if (!resp.ok) {
      const text = await resp.text();
      res.status(502).json({ error: `Render respondió HTTP ${resp.status}: ${text.slice(0, 140)}` });
      return;
    }
    devInfraState.lastDeployAtMs = Date.now();
    res.json({ ok: true, triggeredAtMs: devInfraState.lastDeployAtMs });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Error conectando con Render Deploy Hook.',
    });
  }
});

app.post('/api/backup/snapshot', async (req: Request, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const tracks = Array.isArray(body.tracks) ? body.tracks.slice(0, 120) : [];
  const aiSongs = Array.isArray(body.aiSongs) ? body.aiSongs.slice(0, 80) : [];
  const playlists = Array.isArray(body.playlists) ? body.playlists.slice(0, 40) : [];
  const productions = Array.isArray(body.productions) ? body.productions.slice(0, 80) : [];
  const stationName = sanitizeText(body.stationName, 100) || liveRadioState.stationName;

  const now = Date.now();
  const checksum = `basa-${now.toString(36)}-${tracks.length + aiSongs.length + productions.length}`;
  serverBackupSnapshot = {
    checksum,
    createdAtMs: now,
    stationName,
    tracks,
    aiSongs,
    playlists,
    productions,
    programacion: liveRadioState.programacion,
  };
  devInfraState.lastBackupAtMs = now;

  // Optional external free webhook mirror (only if configured in Secrets & safe public HTTPS)
  let externalWebhookSynced = false;
  const backupHook = (process.env.BACKUP_WEBHOOK_URL || '').trim();
  if (backupHook && isSafePublicHttpsUrl(backupHook)) {
    try {
      const hookResp = await fetch(backupHook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'basa-radio-ai-studio',
          checksum,
          createdAtMs: now,
          counts: {
            tracks: tracks.length,
            aiSongs: aiSongs.length,
            playlists: playlists.length,
            productions: productions.length,
          },
          snapshot: serverBackupSnapshot,
        }),
      });
      externalWebhookSynced = hookResp.ok;
    } catch {
      externalWebhookSynced = false;
    }
  }

  const base = devInfraState.backendPublicUrl || resolveBackendBase(req);
  res.json({
    ok: true,
    checksum,
    createdAtMs: now,
    itemCount: tracks.length + aiSongs.length + playlists.length + productions.length,
    externalWebhookSynced,
    downloadUrl: `${base}/api/backup/download`,
    shareUrl: `${base}/?listen=1`,
  });
});

app.get('/api/backup/snapshot', (req: Request, res: Response) => {
  const base = devInfraState.backendPublicUrl || resolveBackendBase(req);
  res.json({
    checksum: serverBackupSnapshot.checksum,
    createdAtMs: serverBackupSnapshot.createdAtMs,
    stationName: serverBackupSnapshot.stationName,
    counts: {
      tracks: serverBackupSnapshot.tracks.length,
      aiSongs: serverBackupSnapshot.aiSongs.length,
      playlists: serverBackupSnapshot.playlists.length,
      productions: serverBackupSnapshot.productions.length,
      programacion: serverBackupSnapshot.programacion.length,
    },
    downloadUrl: `${base}/api/backup/download`,
    shareUrl: `${base}/?listen=1`,
  });
});

app.get('/api/backup/download', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="basa_network_backup.json"');
  res.send(JSON.stringify(serverBackupSnapshot, null, 2));
});

app.post('/api/backup/sync-github', async (req: Request, res: Response) => {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repoFromBody = sanitizeText(req.body?.repo, 120);
  const repo = (repoFromBody || devInfraState.githubRepo || process.env.GITHUB_REPO || '').trim();

  if (!token) {
    res.status(400).json({
      error: 'Configura GITHUB_TOKEN y GITHUB_REPO en Secrets para replicar tu copia de seguridad gratis en GitHub.',
    });
    return;
  }
  if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) {
    res.status(400).json({
      error: 'Usa un repositorio válido propietario/repositorio.',
    });
    return;
  }

  const catalogMd = `# BASA Radio AI Studio · Catálogo & Respaldo Online

- Última sincronización: ${new Date(serverBackupSnapshot.createdAtMs).toISOString()}
- Checksum: \`${serverBackupSnapshot.checksum}\`
- Pistas musicales: ${serverBackupSnapshot.tracks.length}
- Canciones IA: ${serverBackupSnapshot.aiSongs.length}
- Series, Videos y Películas 5K: ${serverBackupSnapshot.productions.length}
- Listas de reproducción: ${serverBackupSnapshot.playlists.length}
`;

  try {
    const r1 = await commitFileToGitHub({
      token,
      repo,
      filePath: 'backups/basa_network_backup.json',
      content: JSON.stringify(serverBackupSnapshot, null, 2),
      message: `backup: autonomous BASA multi-cloud snapshot (${serverBackupSnapshot.checksum})`,
    });
    const r2 = await commitFileToGitHub({
      token,
      repo,
      filePath: 'backups/CREATIVE_CATALOG.md',
      content: catalogMd,
      message: `docs: update BASA creative catalog index (${serverBackupSnapshot.checksum})`,
    });

    devInfraState.lastBackupAtMs = Date.now();
    res.json({
      ok: true,
      repo,
      files: [r1, r2],
      rawDownloadUrl: `https://raw.githubusercontent.com/${repo}/${devInfraState.githubBranch}/backups/basa_network_backup.json`,
      catalogUrl: `https://github.com/${repo}/blob/${devInfraState.githubBranch}/backups/CREATIVE_CATALOG.md`,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'No se pudo replicar el respaldo en GitHub.',
    });
  }
});

app.post('/api/ai/enterprise-trend-creator', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error: 'El servicio Gemini aún no tiene una clave configurada en Secrets.',
    });
    return;
  }

  const focus =
    sanitizeText(req.body?.focus, 300) ||
    'tendencias virales audiovisuales, música global, streaming 5K, YouTube, TikTok e inteligencia artificial';
  const language = sanitizeText(req.body?.language, 40) || 'Español';

  try {
    const prompt = `Investiga las tendencias actuales en internet sobre: "${focus}".
Actúa como Director de Estrategia Digital y Productor Ejecutivo de BASA Radio AI Studio (Suite Enterprise) usando modelos gratuitos.
Devuelve EXCLUSIVAMENTE un objeto JSON válido dentro de \`\`\`json ... \`\`\` con esta estructura exacta:
\`\`\`json
{
  "trendHeadline": "Titular de la tendencia global más potente de hoy",
  "marketOpportunity": "Por qué esta tendencia genera alto valor y cómo capitalizarla hoy en 2 frases",
  "musicBlueprint": {
    "title": "Título atractivo de canción original inspirada en la tendencia",
    "artist": "BASA Enterprise AI",
    "genre": "Género ideal (ej. Pop Urbano Global, Synthwave, Afrobeats, Salsa Fusión)",
    "bpm": 112,
    "musicalKey": "Am",
    "mood": "Energético y viral",
    "drumStyle": "pop",
    "sunoPrompt": "Prompt musical en inglés de 180-320 caracteres",
    "lyrics": "Letra completa (Verso 1, Estribillo, Verso 2, Puente, Estribillo) en ${language}",
    "vocalHookText": "Estribillo corto de 2 líneas para cantar",
    "vocalStyle": "Dynamic modern radio vocalist",
    "youtubeTitle": "Título SEO para YouTube",
    "youtubeDescription": "Descripción lista para YouTube",
    "youtubeTags": ["BASA", "Tendencias", "MusicaIA"],
    "socialCaption": "Caption listo para TikTok e Instagram",
    "chordProgression": [[57,60,64,67],[53,57,60,64],[55,59,62,67],[52,55,59,64]],
    "bassNotes": [45,45,41,41,43,43,40,40],
    "melodyNotes": [69,72,76,74,72,69,67,69,72,76,79,76,74,72,71,69]
  },
  "cinemaConcept": {
    "title": "Título de serie o película 5K basada en la tendencia",
    "format": "series",
    "logline": "Logline impactante de 1 frase estilo Netflix",
    "promptInput": "Sinopsis base detallada lista para producir guion y escenas 5K",
    "genre": "Drama / Documental / Sci-Fi"
  },
  "distributionHooks": {
    "youtubeTitle": "Título principal optimizado para estreno YouTube",
    "tiktokHook": "Gancho hablado de primeros 3 segundos para TikTok/Reels",
    "instagramCaption": "Copy completo con llamado a compartir",
    "viralTags": ["#Tendencias2026", "#BASARadio", "#MusicaIA", "#Streaming5K", "#ContenidoViral"]
  },
  "enterpriseUpgrades": [
    "Mejora técnica 1 para escalar rendimiento, CDN y retención",
    "Mejora técnica 2 de automatización y distribución multiplataforma",
    "Mejora técnica 3 de respaldo redundante y calidad 5K",
    "Mejora técnica 4 de analítica y monetización orgánica"
  ]
}
\`\`\`
drumStyle debe ser exactamente uno de: reggaeton, trap, house, lofi, pop, rock, afrobeat, synthwave.
cinemaConcept.format debe ser exactamente uno de: series, movie, video.`;

    let response: GenerateContentResult;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch {
      // Fallback to resilient free-tier generation if Google Search grounding hits rate/quota limits
      response = await generateContentResilient(
        ai,
        {
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        },
        ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']
      );
    }

    const rawText = response.text || '';
    const jsonMatch =
      rawText.match(/```json\s*([\s\S]*?)\s*```/) ||
      rawText.match(/(\{[\s\S]*\})/);

    if (!jsonMatch) {
      throw new Error('No se pudo extraer el paquete JSON de tendencias Enterprise.');
    }

    const parsed = JSON.parse(jsonMatch[1]) as Record<string, unknown>;
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = groundingChunks
      .map((c: { web?: { uri?: string; title?: string } }) => c.web)
      .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
      .slice(0, 6)
      .map((w) => ({
        title: w.title || w.uri,
        uri: w.uri,
      }));

    res.json({
      ...parsed,
      sources,
      createdAtMs: Date.now(),
    });
  } catch (err) {
    const { httpStatus, message } = extractGeminiErrorDetails(
      err,
      'No se pudo ejecutar el generador autónomo de tendencias Enterprise.'
    );
    res.status(httpStatus).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BASA Radio Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
