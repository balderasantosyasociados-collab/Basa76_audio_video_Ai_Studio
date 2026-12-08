import {
  AiGeneratedSong,
  CreativeProduction,
  DrumStyle,
  Playlist,
  RadioStream,
  SelfHealRepairEvent,
  ServerWatchdogReport,
  StationConfig,
  SystemSubsystemCheck,
  Track,
} from '../types/radio';
import { createStarterStudioTracks } from './audioSynth';
import { renderAiSongToWav } from './aiMusicRenderer';
import { ProductionUpdateFields } from './firestoreProductions';
import { DEFAULT_CONFIG } from './storage';

const VALID_DRUMS: ReadonlySet<DrumStyle> = new Set([
  'reggaeton',
  'trap',
  'house',
  'lofi',
  'pop',
  'rock',
  'afrobeat',
  'synthwave',
]);

export interface SelfHealAuditInput {
  config: StationConfig;
  tracks: Track[];
  aiSongs: AiGeneratedSong[];
  playlists: Playlist[];
  queueIds: string[];
  streams: RadioStream[];
  userProductions: CreativeProduction[];
  repairedProdIds: Set<string>;
}

export interface SelfHealAuditOutcome {
  subsystems: SystemSubsystemCheck[];
  serverReport: ServerWatchdogReport | null;
  serverLatencyMs: number | null;
  events: SelfHealRepairEvent[];
  detectedIssueSummaries: string[];
  configPatch: Partial<StationConfig> | null;
  repairedTracks: Track[];
  repairedAiSongs: AiGeneratedSong[];
  repairedQueueIds: string[] | null;
  repairedPlaylists: Playlist[] | null;
  firestoreRepairs: { production: CreativeProduction; updates: ProductionUpdateFields }[];
}

export async function runAutonomousSystemAudit(
  input: SelfHealAuditInput
): Promise<SelfHealAuditOutcome> {
  const now = Date.now();
  const events: SelfHealRepairEvent[] = [];
  const subsystems: SystemSubsystemCheck[] = [];
  const detectedIssueSummaries: string[] = [];

  // 1. Server Watchdog Check (Non-blocking real HTTP telemetry)
  let serverReport: ServerWatchdogReport | null = null;
  let serverLatencyMs: number | null = null;
  const t0 = performance.now();
  try {
    const resp = await fetch('/api/system/watchdog', { cache: 'no-store' });
    serverLatencyMs = Math.round(performance.now() - t0);
    if (resp.ok) {
      serverReport = (await resp.json()) as ServerWatchdogReport;
      if (serverReport.autoRepairedCount > 0) {
        events.push({
          id: `ev-srv-${now}`,
          timestamp: now,
          subsystem: 'Servidor & Streaming',
          severity: 'warning',
          issue: `Se detectaron ${serverReport.autoRepairedCount} inconsistencias en el estado en vivo del servidor.`,
          actionTaken: 'Restauración automática de programación y canales en vivo.',
          source: 'auto-5s',
        });
      }
      if (serverReport.issuesFound > 0) {
        for (const c of serverReport.checks.filter((item) => item.status !== 'ok')) {
          detectedIssueSummaries.push(`Archivo servidor ${c.path}: ${c.detail}`);
        }
      }
      subsystems.push({
        id: 'sub-server',
        name: 'Servidor Express & Rutas /api',
        status: serverReport.issuesFound > 0 ? 'warning' : 'ok',
        summary: `${serverReport.healthyCount}/${serverReport.filesChecked} módulos íntegros · ${serverLatencyMs} ms`,
        details: serverReport.geminiAvailable
          ? 'Motor IA Gemini gratuito conectado y operativo.'
          : 'Servidor activo; revisa GEMINI_API_KEY en Secrets para diagnósticos IA.',
        repairedAutomatically: serverReport.autoRepairedCount > 0,
      });
    } else {
      throw new Error(`HTTP ${resp.status}`);
    }
  } catch (err) {
    serverLatencyMs = Math.round(performance.now() - t0);
    const msg = err instanceof Error ? err.message : 'Sin respuesta del servidor';
    detectedIssueSummaries.push(`Watchdog servidor inaccesible: ${msg}`);
    subsystems.push({
      id: 'sub-server',
      name: 'Servidor Express & Rutas /api',
      status: 'critical',
      summary: `Error de conexión (${msg})`,
      details: 'El watchdog reintentará automáticamente en el siguiente ciclo de 5s.',
      repairedAutomatically: false,
    });
  }

  // 2. Station Config & DSP Guard
  const cfgPatch: Partial<StationConfig> = {};
  let cfgFixed = false;
  if (!input.config.stationName || !input.config.stationName.trim()) {
    cfgPatch.stationName = DEFAULT_CONFIG.stationName;
    cfgFixed = true;
  }
  if (!Number.isFinite(input.config.masterVolume) || input.config.masterVolume < 0 || input.config.masterVolume > 1) {
    cfgPatch.masterVolume = DEFAULT_CONFIG.masterVolume;
    cfgFixed = true;
  }
  if (
    !Number.isFinite(input.config.crossfadeSeconds) ||
    input.config.crossfadeSeconds < 0 ||
    input.config.crossfadeSeconds > 8
  ) {
    cfgPatch.crossfadeSeconds = DEFAULT_CONFIG.crossfadeSeconds;
    cfgFixed = true;
  }
  if (!Array.isArray(input.config.eqBands) || input.config.eqBands.length !== 5) {
    cfgPatch.eqBands = [...DEFAULT_CONFIG.eqBands];
    cfgFixed = true;
  } else {
    const clamped = input.config.eqBands.map((g) =>
      Number.isFinite(g) ? Math.max(-12, Math.min(12, g)) : 0
    );
    if (clamped.some((g, i) => g !== input.config.eqBands[i])) {
      cfgPatch.eqBands = clamped;
      cfgFixed = true;
    }
  }

  if (cfgFixed) {
    events.push({
      id: `ev-cfg-${now}`,
      timestamp: now,
      subsystem: 'Consola & Ecualizador DSP',
      severity: 'warning',
      issue: 'Parámetros de volumen, crossfade o bandas EQ fuera de rango.',
      actionTaken: 'Normalización automática de rangos DSP sin interrumpir audio.',
      source: 'auto-5s',
    });
  }
  subsystems.push({
    id: 'sub-dsp',
    name: 'Consola Dual-Band & Ecualizador DSP',
    status: cfgFixed ? 'warning' : 'ok',
    summary: cfgFixed
      ? 'Parámetros DSP autocorregidos'
      : `Volumen ${Math.round(input.config.masterVolume * 100)}% · Crossfade ${input.config.crossfadeSeconds}s`,
    details: 'Rango de ganancia y Web Audio Node validados.',
    repairedAutomatically: cfgFixed,
  });

  // 3. Audio Tracks & Starter WAV Integrity
  const repairedTracks: Track[] = [];
  let startersBackup: Track[] | null = null;
  let corruptedTracksCount = 0;

  for (const track of input.tracks) {
    let needsUpdate = false;
    let nextTrack = { ...track };

    if (!nextTrack.title?.trim()) {
      nextTrack.title = nextTrack.fileName || 'Pista Recuperada BASA';
      needsUpdate = true;
    }
    if (!nextTrack.artist?.trim()) {
      nextTrack.artist = 'BASA Studio';
      needsUpdate = true;
    }
    if (!nextTrack.genre?.trim()) {
      nextTrack.genre = 'Radio Mix';
      needsUpdate = true;
    }
    if (!Number.isFinite(nextTrack.duration) || nextTrack.duration <= 0) {
      nextTrack.duration = Math.max(8, Math.round((nextTrack.fileSize || 44100 * 16) / 88200));
      needsUpdate = true;
    }

    const blobMissing = !(nextTrack.audioBlob instanceof Blob) || nextTrack.audioBlob.size < 44;
    if (blobMissing) {
      corruptedTracksCount += 1;
      if (nextTrack.isStarter) {
        if (!startersBackup) startersBackup = createStarterStudioTracks();
        const match = startersBackup.find((s) => s.id === nextTrack.id);
        if (match?.audioBlob) {
          nextTrack.audioBlob = match.audioBlob;
          nextTrack.fileSize = match.audioBlob.size;
          nextTrack.duration = match.duration;
          needsUpdate = true;
        }
      } else {
        const aiMatch = input.aiSongs.find(
          (s) => s.publishedTrackId === nextTrack.id || `ai-track-${s.id}` === nextTrack.id
        );
        if (aiMatch) {
          try {
            const rendered = await renderAiSongToWav(aiMatch);
            nextTrack.audioBlob = rendered.blob;
            nextTrack.fileSize = rendered.blob.size;
            nextTrack.duration = rendered.duration;
            needsUpdate = true;
          } catch {
            detectedIssueSummaries.push(`Pista "${nextTrack.title}" sin blob de audio válido.`);
          }
        } else {
          detectedIssueSummaries.push(`Pista "${nextTrack.title}" tiene archivo de audio vacío o dañado.`);
        }
      }
    }

    if (needsUpdate) {
      repairedTracks.push(nextTrack);
    }
  }

  if (repairedTracks.length > 0) {
    events.push({
      id: `ev-trk-${now}`,
      timestamp: now,
      subsystem: 'Bóveda Musical IndexedDB',
      severity: 'warning',
      issue: `${repairedTracks.length} pistas con metadatos o audio WAV degradado.`,
      actionTaken: 'Metadatos normalizados y ondas WAV regeneradas automáticamente.',
      source: 'auto-5s',
    });
  }

  subsystems.push({
    id: 'sub-tracks',
    name: 'Bóveda de Audio & Pistas WAV/MP3',
    status: corruptedTracksCount > repairedTracks.length ? 'critical' : repairedTracks.length > 0 ? 'warning' : 'ok',
    summary: `${input.tracks.length} pistas auditadas · ${repairedTracks.length} reparadas`,
    details:
      corruptedTracksCount > repairedTracks.length
        ? 'Hay pistas subidas sin archivo binario recuperable; usa el Analizador IA o vuelve a subirlas.'
        : 'Todas las pistas reproducibles verificadas.',
    repairedAutomatically: repairedTracks.length > 0,
  });

  // 4. AI Songs Integrity
  const repairedAiSongs: AiGeneratedSong[] = [];
  for (const song of input.aiSongs) {
    const missingAudio = !(song.audioBlob instanceof Blob) || song.audioBlob.size < 44;
    if (missingAudio) {
      try {
        const rendered = await renderAiSongToWav(song);
        repairedAiSongs.push({
          ...song,
          audioBlob: rendered.blob,
          fileSize: rendered.blob.size,
          duration: rendered.duration,
          updatedAt: Date.now(),
        });
      } catch {
        detectedIssueSummaries.push(`Canción IA "${song.title}" falló al regenerar WAV.`);
      }
    }
  }
  if (repairedAiSongs.length > 0) {
    events.push({
      id: `ev-ai-${now}`,
      timestamp: now,
      subsystem: 'Motor Musical IA',
      severity: 'warning',
      issue: `${repairedAiSongs.length} canciones IA tenían el audio WAV incompleto.`,
      actionTaken: 'Resíntesis automática de mezcla estéreo 44.1 kHz desde su partitura.',
      source: 'auto-5s',
    });
  }

  // 5. Queue & Playlists Referential Integrity
  const validTrackIds = new Set(input.tracks.map((t) => t.id));
  const cleanedQueue = input.queueIds.filter((id) => validTrackIds.has(id));
  let repairedQueueIds: string[] | null = null;
  if (cleanedQueue.length !== input.queueIds.length) {
    repairedQueueIds = cleanedQueue;
  } else if (cleanedQueue.length === 0) {
    const playable = input.tracks.filter((t) => !t.isJingle).map((t) => t.id);
    if (playable.length > 0) {
      repairedQueueIds = playable;
    }
  }

  let playlistsChanged = false;
  const cleanedPlaylists = input.playlists.map((pl) => {
    const filtered = pl.trackIds.filter((id) => validTrackIds.has(id));
    if (filtered.length !== pl.trackIds.length) {
      playlistsChanged = true;
      return { ...pl, trackIds: filtered };
    }
    return pl;
  });

  if (repairedQueueIds || playlistsChanged) {
    events.push({
      id: `ev-q-${now}`,
      timestamp: now,
      subsystem: 'Cola de Emisión & Listas',
      severity: 'warning',
      issue: 'Se detectaron referencias huérfanas o cola vacía con pistas disponibles.',
      actionTaken: 'Limpieza automática de referencias y reconstrucción de rotación en vivo.',
      source: 'auto-5s',
    });
  }

  subsystems.push({
    id: 'sub-queue',
    name: 'Cola de Rotación & Playlists',
    status: repairedQueueIds || playlistsChanged ? 'warning' : 'ok',
    summary: `${cleanedQueue.length} en cola · ${input.playlists.length} listas activas`,
    details: 'Integridad referencial de IDs verificada.',
    repairedAutomatically: Boolean(repairedQueueIds || playlistsChanged),
  });

  // 6. Streams URL Integrity
  const invalidStreams = input.streams.filter((st) => {
    try {
      const parsed = new URL(st.url);
      return parsed.protocol !== 'http:' && parsed.protocol !== 'https:';
    } catch {
      return true;
    }
  });
  if (invalidStreams.length > 0) {
    for (const s of invalidStreams) {
      detectedIssueSummaries.push(`Emisora "${s.name}" tiene URL inválida: ${s.url}`);
    }
  }
  subsystems.push({
    id: 'sub-streams',
    name: 'Emisoras Externas Online',
    status: invalidStreams.length > 0 ? 'warning' : 'ok',
    summary: `${input.streams.length} emisoras configuradas`,
    details:
      invalidStreams.length > 0
        ? `${invalidStreams.length} URL(s) requieren corrección.`
        : 'Todas las URLs de streaming tienen protocolo válido.',
    repairedAutomatically: false,
  });

  // 7. Firestore Segregated User Productions Check
  const firestoreRepairs: { production: CreativeProduction; updates: ProductionUpdateFields }[] = [];
  for (const prod of input.userProductions) {
    if (input.repairedProdIds.has(prod.id)) continue;
    const badBpm = !Number.isFinite(prod.bpm) || prod.bpm < 60 || prod.bpm > 200;
    const badDrum = !VALID_DRUMS.has(prod.drumStyle);
    const badScenes = !Array.isArray(prod.scenes) || prod.scenes.length === 0;
    const badTitle = !prod.title || !prod.title.trim();

    if (badBpm || badDrum || badScenes || badTitle) {
      input.repairedProdIds.add(prod.id);
      const safeScenes =
        Array.isArray(prod.scenes) && prod.scenes.length > 0
          ? prod.scenes
          : [
              {
                index: 1,
                title: 'Escena Principal Restaurada',
                durationLabel: '03:30',
                visualDescription: prod.synopsis || prod.logline || 'Escena restaurada automáticamente.',
                cameraAndLighting: '5K High HD',
                dialogue: prod.lyrics ? prod.lyrics.slice(0, 220) : 'Narración de estudio.',
                accentColor: '#E11D48',
              },
            ];
      firestoreRepairs.push({
        production: prod,
        updates: {
          title: prod.title?.trim() || 'Producción Recuperada BASA',
          genre: prod.genre?.trim() || 'Cine & Música',
          rating: prod.rating?.trim() || 'ATP',
          logline: prod.logline?.trim() || 'Obra restaurada automáticamente.',
          synopsis: prod.synopsis?.trim() || prod.promptInput || 'Sinopsis de estudio.',
          lyrics: prod.lyrics || '',
          soundtrackPrompt: prod.soundtrackPrompt || '',
          studioStyle: prod.studioStyle || 'BASA Studios',
          targetPlatform: prod.targetPlatform || 'YouTube 5K High HD',
          resolution: prod.resolution || '5K',
          bpm: badBpm ? 108 : prod.bpm,
          drumStyle: badDrum ? 'pop' : prod.drumStyle,
          characters: Array.isArray(prod.characters) ? prod.characters : [],
          scenes: safeScenes,
        },
      });
    }
  }

  if (firestoreRepairs.length > 0) {
    events.push({
      id: `ev-fs-${now}`,
      timestamp: now,
      subsystem: 'Base de Datos Firestore',
      severity: 'warning',
      issue: `${firestoreRepairs.length} documento(s) de producción tenían escenas o BPM incompletos.`,
      actionTaken: 'Esquema Firestore normalizado automáticamente respetando reglas de seguridad.',
      source: 'auto-5s',
    });
  }

  subsystems.push({
    id: 'sub-firestore',
    name: 'Historiales Segregados Firestore',
    status: firestoreRepairs.length > 0 ? 'warning' : 'ok',
    summary: `${input.userProductions.length} documentos auditados`,
    details:
      firestoreRepairs.length > 0
        ? `Auto-reparados ${firestoreRepairs.length} registros incompletos.`
        : 'Esquemas y escenas JSON validados.',
    repairedAutomatically: firestoreRepairs.length > 0,
  });

  return {
    subsystems,
    serverReport,
    serverLatencyMs,
    events,
    detectedIssueSummaries,
    configPatch: cfgFixed ? cfgPatch : null,
    repairedTracks,
    repairedAiSongs,
    repairedQueueIds,
    repairedPlaylists: playlistsChanged ? cleanedPlaylists : null,
    firestoreRepairs,
  };
}
