import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Play,
  Pause,
  Download,
  Lock,
  FileSignature,
  CreditCard,
  Loader2,
  Film,
  Music,
  FileText,
  Mic,
  Sparkles,
  Tv,
  Volume2,
} from 'lucide-react';
import { CreativeProduction, VideoResolution } from '../types/radio';
import { renderAiSongToWav } from '../utils/aiMusicRenderer';
import {
  buildMasterStoryAudioWav,
  computeProductionTimingPlan,
  drawCinemaFrame,
  exportProductionVideoWebM,
  preloadProductionImages,
  ProductionTimingPlan,
} from '../utils/cinemaVideoRenderer';

interface CinemaPlayerModalProps {
  production: CreativeProduction;
  isOwner: boolean;
  onOpenContract: () => void;
  onOpenPayment: () => void;
  onClose: () => void;
}

const VOICE_CHOICES = [
  { id: 'Charon', label: 'Charon · Narrador Documental Profundo' },
  { id: 'Kore', label: 'Kore · Voz Femenina Cálida' },
  { id: 'Puck', label: 'Puck · Dinámica Animada (Muñequito)' },
  { id: 'Fenrir', label: 'Fenrir · Voz Firme Carismática' },
  { id: 'Zephyr', label: 'Zephyr · Melódica Suave' },
];

function base64ToWavBlob(base64: string): Blob {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const CinemaPlayerModal: React.FC<CinemaPlayerModalProps> = ({
  production,
  isOwner,
  onOpenContract,
  onOpenPayment,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const imageMapRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const baseMusicBlobRef = useRef<Blob | null>(null);
  const voiceClipsRef = useRef<Record<number, Blob>>({});

  const [visualMode, setVisualMode] = useState<'cinema' | 'cartoon'>(
    production.visualMode || 'cinema'
  );
  const [selectedVoice, setSelectedVoice] = useState<string>(
    production.visualMode === 'cartoon' ? 'Puck' : 'Charon'
  );
  const [masterAudioBlob, setMasterAudioBlob] = useState<Blob | null>(null);
  const [timingPlan, setTimingPlan] = useState<ProductionTimingPlan>(() =>
    computeProductionTimingPlan(production)
  );
  const [isPreparingAudio, setIsPreparingAudio] = useState(true);
  const [isGeneratingVoiceover, setIsGeneratingVoiceover] = useState(false);
  const [voiceProgress, setVoiceProgress] = useState<string | null>(null);
  const [voiceReadyCount, setVoiceReadyCount] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [exportRes, setExportRes] = useState<VideoResolution>(production.resolution || '5K');
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);

  const canDownload =
    Boolean(production.allowDirectDownload) ||
    production.ownerId === 'basa-estreno' ||
    (isOwner && production.contractSigned && production.isPaid);

  const showLicenseBox = !canDownload && isOwner;

  // Preload all real family & scene images + synthesize full-duration master audio track
  useEffect(() => {
    let active = true;
    voiceClipsRef.current = {};
    setVoiceReadyCount(0);
    setVoiceError(null);
    setIsPreparingAudio(true);

    (async () => {
      try {
        const [imgs, musicRes] = await Promise.all([
          preloadProductionImages(production),
          renderAiSongToWav({
            title: production.title,
            artist: production.ownerName,
            genre: production.genre,
            bpm: production.bpm,
            musicalKey: 'Am',
            mood: production.genre,
            drumStyle: production.drumStyle,
            sunoPrompt: production.soundtrackPrompt,
            lyrics: production.lyrics,
            vocalHookText: '',
            vocalStyle: '',
            youtubeTitle: production.title,
            youtubeDescription: production.logline,
            youtubeTags: [],
            socialCaption: production.logline,
            chordProgression: production.chordProgression,
            bassNotes: production.bassNotes,
            melodyNotes: production.melodyNotes,
          }),
        ]);
        if (!active) return;

        imageMapRef.current = imgs;
        baseMusicBlobRef.current = musicRes.blob;

        const built = await buildMasterStoryAudioWav({
          production,
          baseMusicBlob: musicRes.blob,
          narrationBlobsByScene: {},
        });
        if (!active) return;

        setMasterAudioBlob(built.blob);
        setTimingPlan(built.timingPlan);
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        const url = URL.createObjectURL(built.blob);
        audioUrlRef.current = url;
        if (audioRef.current) {
          audioRef.current.src = url;
        }
      } catch {
        // Fallback gracefully if audio fails
      } finally {
        if (active) setIsPreparingAudio(false);
      }
    })();

    return () => {
      active = false;
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, [production]);

  // Real-time 16:9 Cinema / 2D Cartoon Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = () => {
      const audio = audioRef.current;
      const defaultOffset = timingPlan.sceneTimings[activeSceneIndex]?.startSec || 3.4;
      const elapsed = audio && audio.currentTime > 0 ? audio.currentTime : defaultOffset;
      const total =
        audio && Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : timingPlan.totalDurationSec;

      if (audio && !audio.paused) {
        setCurrentTimeSec(elapsed);
        const foundIdx = timingPlan.sceneTimings.findIndex(
          (st) => elapsed >= st.startSec && elapsed < st.endSec
        );
        if (foundIdx >= 0 && foundIdx !== activeSceneIndex) {
          setActiveSceneIndex(foundIdx);
        }
      }

      drawCinemaFrame(
        ctx,
        canvas.width,
        canvas.height,
        production,
        elapsed,
        total,
        undefined,
        imageMapRef.current,
        visualMode,
        timingPlan
      );
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [production, activeSceneIndex, visualMode, timingPlan]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !audio.src) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      await audio.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const jumpToScene = (idx: number) => {
    setActiveSceneIndex(idx);
    const targetSec = timingPlan.sceneTimings[idx]?.startSec ?? 3.2;
    setCurrentTimeSec(targetSec);
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration) && audio.duration > 3) {
      audio.currentTime = Math.min(audio.duration - 0.5, targetSec);
      if (!isPlaying) {
        audio.play().catch(() => {});
        setIsPlaying(true);
      }
    }
  };

  // Generate Natural AI Spanish Voiceover for Every Chapter & Mix with Soundtrack
  const handleGenerateAllVoiceovers = async () => {
    if (!baseMusicBlobRef.current || isGeneratingVoiceover) return;
    setIsGeneratingVoiceover(true);
    setVoiceError(null);
    const scenes = production.scenes || [];
    const clips: Record<number, Blob> = { ...voiceClipsRef.current };
    let generated = Object.keys(clips).length;

    try {
      for (let i = 0; i < scenes.length; i++) {
        const sc = scenes[i];
        if (clips[sc.index]) continue;
        setVoiceProgress(`Grabando voz natural IA (${i + 1}/${scenes.length}): ${sc.title.slice(0, 26)}...`);
        const textToSpeak = sc.narrationText || sc.dialogue || sc.visualDescription;
        const resp = await fetch('/api/ai/scene-voiceover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sceneNumber: sc.index,
            voiceName: selectedVoice,
            style:
              visualMode === 'cartoon'
                ? 'Expressive, joyful animated series storyteller in clear Latin American Spanish'
                : 'Warm, emotional, inspiring Latin American Spanish documentary storyteller',
            text: textToSpeak,
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.audioBase64) {
          throw new Error(data.error || `Error sintetizando voz para escena ${sc.index}.`);
        }
        clips[sc.index] = base64ToWavBlob(data.audioBase64);
        generated += 1;
        setVoiceReadyCount(generated);
      }

      voiceClipsRef.current = clips;
      setVoiceProgress('Mezclando narración natural + orquesta 44.1 kHz...');

      const built = await buildMasterStoryAudioWav({
        production,
        baseMusicBlob: baseMusicBlobRef.current,
        narrationBlobsByScene: clips,
      });

      setMasterAudioBlob(built.blob);
      setTimingPlan(built.timingPlan);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      const url = URL.createObjectURL(built.blob);
      audioUrlRef.current = url;
      if (audioRef.current) {
        const wasPlaying = !audioRef.current.paused;
        audioRef.current.src = url;
        audioRef.current.currentTime = 0;
        if (wasPlaying) {
          await audioRef.current.play().catch(() => {});
        }
      }
      setVoiceProgress(null);
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : 'No se pudo completar la narración con IA.'
      );
      setVoiceProgress(null);
    } finally {
      setIsGeneratingVoiceover(false);
    }
  };

  const handleDownloadVideoMaster = async () => {
    if (!canDownload || !masterAudioBlob) return;
    setExportProgress(0);
    try {
      const webm = await exportProductionVideoWebM({
        production,
        soundtrackBlob: masterAudioBlob,
        exportResolution: exportRes,
        visualModeOverride: visualMode,
        timingPlanOverride: timingPlan,
        onProgress: (pct) => setExportProgress(pct),
      });
      const url = URL.createObjectURL(webm);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${production.title.replace(/[^a-z0-9\-_ ]/gi, '_')}_${
        visualMode === 'cartoon' ? 'Munequito_' : ''
      }${exportRes}.webm`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setExportProgress(null);
    }
  };

  const handleDownloadAudio = () => {
    if (!canDownload || !masterAudioBlob) return;
    const url = URL.createObjectURL(masterAudioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${production.title.replace(/[^a-z0-9\-_ ]/gi, '_')}_Master_Completo.wav`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const handleDownloadScript = () => {
    if (!canDownload) return;
    const text = [
      `TÍTULO: ${production.title}`,
      `FORMATO: ${production.format.toUpperCase()} (${production.resolution}) · MODO: ${visualMode.toUpperCase()}`,
      `DURACIÓN REAL TOTAL: ${formatClock(timingPlan.totalDurationSec)}`,
      `ESTUDIO: ${production.studioStyle} · PLATAFORMA: ${production.targetPlatform}`,
      `GÉNERO: ${production.genre} · CLASIFICACIÓN: ${production.rating}`,
      '',
      `LOGLINE: ${production.logline}`,
      '',
      `SINOPSIS:\n${production.synopsis}`,
      '',
      'REPARTO Y FOTOS REALES:',
      ...production.characters.map(
        (c) => `- ${c.name} (${c.role})${c.avatarUrl ? ` [${c.avatarUrl}]` : ''}: ${c.description}`
      ),
      '',
      'CAPÍTULOS / ESCENAS:',
      ...timingPlan.sceneTimings.map(
        (st) =>
          `\n${st.scene.index}. ${st.scene.title} (${formatClock(st.startSec)} -> ${formatClock(
            st.endSec
          )})\nFoto/Visual Ref: ${st.scene.imageUrl || 'Estudio'}\nCámara/Luz: ${
            st.scene.cameraAndLighting
          }\nVisual: ${st.scene.visualDescription}\nNarración: "${
            st.scene.narrationText || st.scene.dialogue
          }"`
      ),
      '',
      `LETRA TEMA PRINCIPAL:\n${production.lyrics}`,
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${production.title.replace(/[^a-z0-9\-_ ]/gi, '_')}_Guion_Completo.txt`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const totalSec = useMemo(() => timingPlan.totalDurationSec, [timingPlan]);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-5xl rounded-xl border border-white/15 bg-[#121722] overflow-hidden my-6">
        <audio ref={audioRef} onEnded={() => setIsPlaying(false)} className="hidden" />

        {/* Modal Top Bar */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-amber-300 font-semibold">{production.studioStyle}</span>
              <span aria-hidden="true">·</span>
              <span>{production.resolution} High HD</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-emerald-300">
                Duración Real: {formatClock(totalSec)} ({production.scenes.length} cap.)
              </span>
            </div>
            <h3 className="text-lg font-bold text-white truncate mt-0.5">{production.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[84vh] overflow-y-auto">
          {/* 16:9 Interactive Cinema / Cartoon Theatre Viewport */}
          <div className="rounded-xl overflow-hidden border border-white/10 bg-black">
            <canvas ref={canvasRef} width={1280} height={720} className="w-full aspect-video block" />

            {/* Scrub Bar */}
            <div className="px-4 pt-2 bg-[#0B0E14]">
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.round(totalSec))}
                value={Math.min(Math.round(totalSec), Math.round(currentTimeSec))}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCurrentTimeSec(val);
                  if (audioRef.current) {
                    audioRef.current.currentTime = val;
                  }
                }}
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>

            <div className="px-4 py-3 bg-[#0B0E14] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={isPreparingAudio}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                >
                  {isPreparingAudio ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  <span>
                    {isPreparingAudio
                      ? 'Masterizando Audio...'
                      : isPlaying
                      ? 'Pausar Proyección'
                      : 'Reproducir Completa'}
                  </span>
                </button>

                <span className="text-xs font-mono tabular-nums text-slate-300">
                  {formatClock(currentTimeSec)} / {formatClock(totalSec)}
                </span>
              </div>

              {/* Visual Mode Switcher: Cinema Real vs Muñequito 2D */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#121722] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setVisualMode('cinema')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                      visualMode === 'cinema'
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Cine Realista 5K</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisualMode('cartoon')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                      visualMode === 'cartoon'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Tv className="w-3.5 h-3.5" />
                    <span>Muñequito 2D (Guía)</span>
                  </button>
                </div>

                {canDownload && (
                  <select
                    value={exportRes}
                    onChange={(e) => setExportRes(e.target.value as VideoResolution)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#121722] border border-white/10 text-xs text-white"
                  >
                    <option value="1080p">Full HD 1080p (Descarga Rápida)</option>
                    <option value="4K">4K UHD (3840×2160)</option>
                    <option value="5K">5K High HD (5120×2880)</option>
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Natural AI Voiceover + Direct Download Control Strip */}
          <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Mic className="w-4 h-4 text-amber-400" />
                  <span>Narración Natural con Voz IA &amp; Descarga Maestra</span>
                </h4>
                <p className="text-xs text-slate-400">
                  Sintetiza la voz natural capítulo por capítulo mezclada con la orquesta (
                  {voiceReadyCount}/{production.scenes.length} capítulos locutados).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedVoice}
                  onChange={(e) => {
                    setSelectedVoice(e.target.value);
                    voiceClipsRef.current = {};
                    setVoiceReadyCount(0);
                  }}
                  className="px-2.5 py-2 rounded-lg bg-[#121722] border border-white/10 text-xs text-white"
                >
                  {VOICE_CHOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={isGeneratingVoiceover || isPreparingAudio}
                  onClick={handleGenerateAllVoiceovers}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                >
                  {isGeneratingVoiceover ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isGeneratingVoiceover
                      ? 'Sintetizando Voz IA...'
                      : voiceReadyCount >= production.scenes.length && voiceReadyCount > 0
                      ? 'Voz Natural Lista (Rehacer)'
                      : 'Generar Voz Natural Completa'}
                  </span>
                </button>
              </div>
            </div>

            {voiceProgress && (
              <p className="text-xs text-amber-300 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                <span>{voiceProgress}</span>
              </p>
            )}
            {voiceError && <p className="text-xs text-rose-400">{voiceError}</p>}

            {/* Download Row (Unlocked for BASA-Estreno / Test masters or Licensed Vault works) */}
            {canDownload ? (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
                <button
                  type="button"
                  onClick={handleDownloadVideoMaster}
                  disabled={exportProgress !== null || !masterAudioBlob}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                >
                  {exportProgress !== null ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {exportProgress !== null
                      ? `Renderizando Video Completo ${exportProgress}%`
                      : `Descargar Película/Serie ${exportRes} (.WebM)`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadAudio}
                  disabled={!masterAudioBlob}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                >
                  <Music className="w-3.5 h-3.5 text-amber-300" />
                  <span>Descargar Audio Voz + Música (.WAV)</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadScript}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Descargar Guion Completo (.TXT)</span>
                </button>
              </div>
            ) : (
              showLicenseBox && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/8">
                  <div className="flex items-center gap-2 text-xs text-amber-300">
                    <Lock className="w-4 h-4" />
                    <span>Para exportar obras comerciales de Bóveda, firma derechos o activa licencia gratuita.</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!production.contractSigned && (
                      <button
                        type="button"
                        onClick={onOpenContract}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                        <span>1. Firmar Contrato</span>
                      </button>
                    )}
                    {!production.isPaid && (
                      <button
                        type="button"
                        onClick={onOpenPayment}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>2. Activar Licencia</span>
                      </button>
                    )}
                  </div>
                </div>
              )
            )}
          </div>

          {/* Synopsis, Cast with Real Photos & Chapter Selector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 space-y-2">
                <h4 className="text-xs font-semibold text-amber-300">Sinopsis &amp; Logline</h4>
                <p className="text-xs text-white font-medium">{production.logline}</p>
                <p className="text-xs text-slate-400 whitespace-pre-line leading-relaxed">
                  {production.synopsis}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 space-y-2.5">
                <h4 className="text-xs font-semibold text-slate-300">
                  Reparto Real y Personajes ({production.characters.length})
                </h4>
                {production.characters.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 text-xs border-t border-white/6 pt-2.5 first:border-0 first:pt-0"
                  >
                    {c.avatarUrl && (
                      <img
                        src={c.avatarUrl}
                        alt={c.name}
                        className="w-11 h-11 rounded-full object-cover border border-white/20 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-white">
                        {c.name} · <span className="text-rose-400 font-normal">{c.role}</span>
                      </p>
                      <p className="text-slate-400 mt-0.5">{c.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#0B0E14] p-4 space-y-3">
              <h4 className="text-xs font-semibold text-slate-300">
                Capítulos y Escenas Completas (Clic para saltar al instante)
              </h4>
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {timingPlan.sceneTimings.map((st, i) => {
                  const sc = st.scene;
                  return (
                    <button
                      key={sc.index}
                      type="button"
                      onClick={() => jumpToScene(i)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer flex items-start gap-3 ${
                        activeSceneIndex === i
                          ? 'bg-rose-500/12 border-rose-500/40'
                          : 'bg-[#121722] border-white/8 hover:border-white/20'
                      }`}
                    >
                      {sc.imageUrl && (
                        <img
                          src={sc.imageUrl}
                          alt={sc.title}
                          className="w-16 h-11 rounded object-cover border border-white/10 shrink-0 mt-0.5"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-white truncate">
                            {sc.index}. {sc.title}
                          </span>
                          <span className="font-mono text-amber-300 shrink-0">
                            {formatClock(st.startSec)} ({st.durationSec}s)
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                          {sc.visualDescription}
                        </p>
                        <p className="text-[11px] text-amber-300 mt-1 italic line-clamp-2">
                          &ldquo;{sc.narrationText || sc.dialogue}&rdquo;
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
