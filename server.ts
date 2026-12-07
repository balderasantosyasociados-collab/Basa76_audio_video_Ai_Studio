import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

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

function sanitizeText(val: unknown, maxLen = 600): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

const app = express();
app.use(express.json({ limit: '4mb' }));

// Allow Streamlit Cloud & cross-device radio bridges to communicate with backend routes
app.use((req: Request, res: Response, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    const message = err instanceof Error ? err.message : 'Error consultando tendencias con Gemini.';
    res.status(500).json({ error: message });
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    const message = err instanceof Error ? err.message : 'Error componiendo canción con IA.';
    res.status(500).json({ error: message });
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
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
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
    const message = err instanceof Error ? err.message : 'Error generando voz IA.';
    res.status(500).json({ error: message });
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    const message = err instanceof Error ? err.message : 'Error generando la producción creativa.';
    res.status(500).json({ error: message });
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    const message = err instanceof Error ? err.message : 'Error generando el plan de estreno YouTube.';
    res.status(500).json({ error: message });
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
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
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
    const message = err instanceof Error ? err.message : 'Error generando locución IA.';
    res.status(500).json({ error: message });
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

app.get('/api/streamlit/export-config', (_req: Request, res: Response) => {
  const configToml = `[theme]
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
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="config.toml"');
  res.send(configToml);
});

app.get('/api/streamlit/export-app', (req: Request, res: Response) => {
  const hostProto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const hostName = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  const rawBase =
    process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : `${hostProto}://${hostName}`;
  const safeBackend = rawBase.replace(/"/g, '');

  const pythonApp = `import os
import requests
import streamlit as st
import streamlit.components.v1 as components

st.set_page_config(
    page_title="BASA Radio — Emisora Online & Estudio IA 5K",
    page_icon="🎙️",
    layout="wide",
    initial_sidebar_state="expanded",
)

BACKEND = os.getenv("BACKEND", "${safeBackend}").rstrip("/")

# Tema oscuro idéntico al Estudio BASA Radio en AI Studio (#0B0E14 / #0F131C / #121722)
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
      .basa-card {
        background-color: #121722;
        border: 1px solid rgba(255,255,255,0.10);
        border-radius: 12px;
        padding: 18px;
        margin-bottom: 14px;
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
    </style>
    """,
    unsafe_allow_html=True,
)

# Ping autónomo hacia el Estudio Master
try:
    requests.post(
        f"{BACKEND}/api/streamlit/ping",
        json={"source": "streamlit-cloud", "appUrl": "https://basa76-audio-video-ai-studio.streamlit.app/"},
        timeout=3,
    )
except Exception:
    pass

MENU_ITEMS = [
    "Estudio en Vivo",
    "IA Musical Autónoma",
    "Crear Espacio",
    "Cine y Series 5K HD",
    "Control Master & Streamlit",
    "Mi Música",
    "Programas y Listas",
    "Emisoras Online",
    "Ecualizador y Ajustes",
]

with st.sidebar:
    st.markdown("## 🎙️ BASA Radio")
    st.caption("Emisora Dual-Band & Estudio IA 5K")
    view_mode = st.radio(
        "Modo de Visualización",
        ["Estudio Completo (Igual a AI Studio)", "Panel Nativo Streamlit (API)"],
        index=0,
    )
    st.divider()
    active_menu = st.radio("Menú Principal", MENU_ITEMS, index=0)
    st.divider()
    st.markdown(f"[Abrir Estudio en Pantalla Completa]({BACKEND})")
    st.markdown(f"[Modo Auto IA / TV / Móvil]({BACKEND}/?listen=1)")

if view_mode == "Estudio Completo (Igual a AI Studio)":
    st.markdown(
        f"""
        <div class="basa-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-size:12px;color:#F59E0B;font-weight:600;">CONEXIÓN EN VIVO · MODO ESPEJO AI STUDIO</div>
            <div style="font-size:18px;font-weight:700;color:#FFFFFF;">BASA Radio — {active_menu}</div>
          </div>
          <a href="{BACKEND}" target="_blank" style="background:#E11D48;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none;font-size:12px;font-weight:600;">
            Abrir en Pestaña Nueva ↗
          </a>
        </div>
        """,
        unsafe_allow_html=True,
    )
    components.iframe(BACKEND, height=880, scrolling=True)
else:
    st.markdown(f"### {active_menu} · Control Directo Streamlit")
    estado = {}
    try:
        estado = requests.get(f"{BACKEND}/streaming", timeout=6).json()
    except Exception as err:
        st.warning(f"Conectando con el estudio ({err})...")

    col1, col2 = st.columns(2)
    with col1:
        band_a = estado.get("dualBand", {}).get("bandA", {})
        st.markdown('<div class="basa-card">', unsafe_allow_html=True)
        st.markdown("**BANDA A · Estrenos y Nuevo Producido**")
        st.write(band_a.get("title", "En espera"))
        st.caption(f"{band_a.get('artist', 'BASA Auto-DJ')} · {band_a.get('genre', 'Global Mix')}")
        st.markdown("</div>", unsafe_allow_html=True)
    with col2:
        band_b = estado.get("dualBand", {}).get("bandB", {})
        st.markdown('<div class="basa-card">', unsafe_allow_html=True)
        st.markdown("**BANDA B · Archivo Aleatorio (Temas y Cine 5K)**")
        st.write(band_b.get("title", "Archivo Aleatorio 24/7"))
        st.caption(f"{band_b.get('artist', 'Vault Música & Cine')} · {band_b.get('genre', 'Aleatorio')}")
        st.markdown("</div>", unsafe_allow_html=True)

    if active_menu in ["Estudio en Vivo", "Control Master & Streamlit"]:
        st.subheader("Locutor IA en Vivo")
        texto = st.text_area(
            "Guion para locución",
            "Estás escuchando BASA Radio Dual-Band en vivo para todo el mundo.",
        )
        if st.button("Generar y Emitir Locución IA"):
            r = requests.post(f"{BACKEND}/locutor", json={"texto": texto}, timeout=30)
            data = r.json()
            if r.ok and data.get("url"):
                st.success("Locución generada al aire")
                st.audio(f"{BACKEND}{data['url']}")
            else:
                st.error(data.get("error", "Error generando locución"))

        st.subheader("Director Master IA")
        directiva = st.text_input("Directriz global", "Alternar música mundial, estrenos en Banda A y cine 5K en Banda B.")
        if st.button("Ejecutar Dirección Master IA"):
            r = requests.post(f"{BACKEND}/api/ai/master-director", json={"directive": directiva}, timeout=30)
            if r.ok:
                st.json(r.json())
            else:
                st.error(r.text)

    elif active_menu == "IA Musical Autónoma":
        st.subheader("Crear Tema Musical IA con Prompt")
        prompt = st.text_area("Describe la canción o tendencia", "Reggaetón melódico futurista sobre noches de radio digital")
        genero = st.selectbox("Género Mundial", ["Reggaetón Melódico", "Salsa Brava", "Afrobeats", "Bachata Urbana", "Synthwave", "K-Pop", "House Electrónico"])
        if st.button("Componer Tema y Letra IA"):
            r = requests.post(f"{BACKEND}/api/ai/compose", json={"prompt": prompt, "genre": genero, "language": "Español"}, timeout=30)
            if r.ok:
                st.json(r.json())
            else:
                st.error(r.text)

    elif active_menu in ["Crear Espacio", "Cine y Series 5K HD"]:
        st.subheader("Crear Música, Video, Serie o Película 5K")
        idea = st.text_area("Escribe una palabra, oración o tema completo")
        formato = st.selectbox("Formato", ["series", "movie", "video", "music"])
        if st.button("Generar Producción 5K"):
            r = requests.post(
                f"{BACKEND}/api/ai/create-production",
                json={"promptInput": idea, "format": formato, "resolution": "5K"},
                timeout=40,
            )
            if r.ok:
                st.json(r.json())
            else:
                st.error(r.text)

    elif active_menu in ["Mi Música", "Programas y Listas", "Emisoras Online", "Ecualizador y Ajustes"]:
        st.subheader("Playlist Activa y Programación 24/7")
        with st.form("add_track_form"):
            titulo = st.text_input("Título")
            artista = st.text_input("Artista")
            genero = st.text_input("Género", "Global Mix")
            banda = st.selectbox("Emisora", ["A", "B"])
            url = st.text_input("URL del track o stream", f"{BACKEND}/api/radio/state")
            if st.form_submit_button("Agregar a Emisora Online"):
                r = requests.post(
                    f"{BACKEND}/playlist/agregar",
                    json={"titulo": titulo, "artista": artista, "genero": genero, "banda": banda, "url": url},
                    timeout=8,
                )
                if r.ok:
                    st.success("Agregado a la emisora online")
        try:
            st.dataframe(requests.get(f"{BACKEND}/playlist", timeout=6).json())
            st.json(requests.get(f"{BACKEND}/programacion", timeout=6).json())
        except Exception as err:
            st.error(str(err))
`;

  res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="app.py"');
  res.send(pythonApp);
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    const message = err instanceof Error ? err.message : 'Error ejecutando el Director Master IA.';
    res.status(500).json({ error: message });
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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
    const message = err instanceof Error ? err.message : 'Error generando el motor de monetización.';
    res.status(500).json({ error: message });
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
