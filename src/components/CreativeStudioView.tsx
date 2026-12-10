import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Clapperboard,
  Film,
  Tv,
  Music,
  Video,
  FileSignature,
  CreditCard,
  Play,
  Globe,
  Lock,
  CheckCircle2,
  Loader2,
  UserCheck,
  LogIn,
  Pencil,
  Trash2,
  Sparkles,
  Plus,
  Mic,
  FileText,
  Wand2,
  Download,
  Radio,
  Copy,
  Check,
  BookmarkPlus,
  Paperclip,
  Palette,
  X,
} from 'lucide-react';
import {
  AiGeneratedSong,
  AiSongBlueprint,
  AudioProductionResult,
  BasaEstrenoProject,
  CreationEngineMode,
  CreativeProduction,
  DrumStyle,
  LicenseTier,
  ProductionCharacter,
  ProductionFormat,
  ProductionScene,
  PromptPackResult,
  SourceBasis,
  VideoResolution,
} from '../types/radio';
import { renderAiSongToWav } from '../utils/aiMusicRenderer';
import { ProductionUpdateFields } from '../utils/firestoreProductions';
import {
  createSpeakers2020GuestPreview,
  createSpeakers2020MovieDraft,
  SPEAKERS_2020_STORY_TEXT,
} from '../utils/featuredStoryMovie';
import {
  HISTORIA_COMPLETA_BALDERA_PROJECT,
  REAL_CAST_PRESETS,
  SERIE_MUNEQUITO_GUIA_PROJECT,
  convertEstrenoToGuestPreview,
  convertEstrenoToProductionDraft,
} from '../utils/basaEstrenoPattern';
import { PreparedStoryMediaFile, prepareStoryMediaFiles } from '../utils/mediaUploadHelper';
import { CinemaPlayerModal } from './CinemaPlayerModal';
import { CopyrightContractModal, PaymentGateModal } from './ContractAndPaymentModals';
import { ProductionFullEditor } from './ProductionFullEditor';

interface CreativeStudioViewProps {
  user: User | null;
  authLoading: boolean;
  userProductions: CreativeProduction[];
  initialMode?: CreationEngineMode;
  initialPromptSeed?: { text: string; key: number } | null;
  onSignIn: () => Promise<void>;
  onCreateProduction: (
    draft: Omit<
      CreativeProduction,
      | 'ownerId'
      | 'ownerName'
      | 'contractSigned'
      | 'isPaid'
      | 'licenseTier'
      | 'isPublicCatalog'
      | 'createdAtMs'
      | 'updatedAtMs'
    >
  ) => Promise<void>;
  onUpdateProduction: (
    production: CreativeProduction,
    updates: ProductionUpdateFields
  ) => Promise<void>;
  onDeleteProduction: (productionId: string) => Promise<void>;
  onSignContract: (
    production: CreativeProduction,
    signerName: string,
    docId: string,
    hash: string
  ) => Promise<void>;
  onUnlockPayment: (
    production: CreativeProduction,
    tier: Exclude<LicenseTier, 'none'>,
    amountUsd: number,
    paymentMethodLabel: string
  ) => Promise<void>;
  onTogglePublic: (production: CreativeProduction, makePublic: boolean) => Promise<void>;
  onSaveAiSong: (song: AiGeneratedSong) => Promise<void>;
  onPublishToRadio: (song: AiGeneratedSong, playImmediately?: boolean) => Promise<void>;
  onSaveAudioTrack: (
    audio: {
      title: string;
      artist: string;
      genre: string;
      duration: number;
      lyrics?: string;
      audioBlob: Blob;
    },
    playImmediately?: boolean
  ) => Promise<void>;
  onOpenCinemaVault: () => void;
}

const ENGINE_MODES: {
  id: CreationEngineMode;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'audio', label: 'Audio & Voz IA', shortDesc: 'Podcast, spot y locución WAV', icon: Mic },
  { id: 'music', label: 'Música', shortDesc: 'Instrumental y banda sonora', icon: Music },
  { id: 'song', label: 'Canciones', shortDesc: 'Letra + Voz IA + mezcla WAV', icon: Sparkles },
  { id: 'prompt', label: 'Prompts IA', shortDesc: 'Paquete Suno, Veo, Cine 5K', icon: Wand2 },
  { id: 'series', label: 'Series', shortDesc: 'Temporada estilo Netflix', icon: Tv },
  { id: 'video', label: 'Videos 5K', shortDesc: 'Videoclip cinematográfico', icon: Video },
  { id: 'movie', label: 'Películas 5K', shortDesc: 'Largometraje y guion full', icon: Film },
];

const SOURCE_OPTIONS: { id: SourceBasis; label: string; hint: string }[] = [
  { id: 'original', label: 'Historia Propia', hint: 'Universo y argumento 100% inéditos' },
  { id: 'myth', label: 'Basado en Mito o Leyenda', hint: 'Mitología universal o relatos ancestrales' },
  { id: 'real_history', label: 'Basado en Historia Real', hint: 'Crónica histórica o hechos reales' },
];

const STUDIO_STYLES = [
  'Walt Disney / Animación Épica',
  'Sony / Columbia Pictures',
  'Netflix Original Series',
  'BASA Pictures / YouTube 5K',
];

const TARGET_PLATFORMS = [
  'Netflix & Streaming',
  'YouTube 5K High HD',
  'Cine & Salas IMAX',
  'Spotify, TikTok & Todas las Redes',
];

const AUDIO_TYPES = [
  'Podcast / Cápsula Radial',
  'Spot Comercial de Radio',
  'Audiolibro / Narración Épica',
  'Presentación de Estreno En Vivo',
];

const MUSIC_GENRES = [
  'Automático (Según tu idea)',
  'Reggaetón Melódico',
  'Salsa Brava',
  'Bachata Urbana',
  'Merengue Típico',
  'Pop Urbano / Global',
  'Afrobeats',
  'Synthwave Nocturno',
  'Orquestal Cinematográfico',
  'Lo-Fi Chill',
  'Rock / Alternativo',
  'Gospel Contemporáneo',
  'Corrido / Regional',
];

const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore · Femenina Clara' },
  { id: 'Puck', label: 'Puck · Juvenil Dinámica' },
  { id: 'Charon', label: 'Charon · Narrador Profundo' },
  { id: 'Fenrir', label: 'Fenrir · Urbana Grave' },
  { id: 'Zephyr', label: 'Zephyr · Melódica Suave' },
];

const QUICK_SEEDS: { label: string; mode: CreationEngineMode; text: string }[] = [
  {
    label: 'Historia Speakers 2020 (Pg 169-171)',
    mode: 'movie',
    text: SPEAKERS_2020_STORY_TEXT,
  },
  {
    label: 'Canción: Amanecer Caribeño',
    mode: 'song',
    text: 'Una canción alegre sobre cruzar el océano cumpliendo los sueños desde cero.',
  },
  {
    label: 'Audio Podcast: El Poder de Tu Voz',
    mode: 'audio',
    text: 'Cápsula inspiradora de radio sobre transformar las pruebas difíciles en propósito.',
  },
  {
    label: 'Prompts Multi-IA: Ciudad Sumergida',
    mode: 'prompt',
    text: 'La ciudad sumergida bajo el Caribe guarda el último acorde perdido.',
  },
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

function downloadBlobFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

type ResultStageKind = 'cinema' | 'song' | 'audio' | 'prompt';

export const CreativeStudioView: React.FC<CreativeStudioViewProps> = ({
  user,
  authLoading,
  userProductions,
  initialMode,
  initialPromptSeed,
  onSignIn,
  onCreateProduction,
  onUpdateProduction,
  onDeleteProduction,
  onSignContract,
  onUnlockPayment,
  onTogglePublic,
  onSaveAiSong,
  onPublishToRadio,
  onSaveAudioTrack,
  onOpenCinemaVault,
}) => {
  const [mode, setMode] = useState<CreationEngineMode>(initialMode || 'song');
  const [promptInput, setPromptInput] = useState('');
  const [sourceBasis, setSourceBasis] = useState<SourceBasis>('original');
  const [studioStyle, setStudioStyle] = useState(STUDIO_STYLES[1]);
  const [targetPlatform, setTargetPlatform] = useState(TARGET_PLATFORMS[0]);
  const [resolution, setResolution] = useState<VideoResolution>('5K');
  const [visualMode, setVisualMode] = useState<'cinema' | 'cartoon'>('cinema');
  const [language, setLanguage] = useState('Español');
  const [attachedMedia, setAttachedMedia] = useState<PreparedStoryMediaFile[]>([]);
  const [mediaBusy, setMediaBusy] = useState(false);

  // Audio / Music / Song specific controls
  const [audioType, setAudioType] = useState(AUDIO_TYPES[0]);
  const [musicGenre, setMusicGenre] = useState(MUSIC_GENRES[0]);
  const [selectedVoice, setSelectedVoice] = useState('Kore');
  const [autoPublishToRadio, setAutoPublishToRadio] = useState(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStatus, setGenerationStatus] = useState('');
  const [seedingFeatured, setSeedingFeatured] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Results for each category
  const [resultStage, setResultStage] = useState<ResultStageKind>('cinema');
  const [localPreview, setLocalPreview] = useState<CreativeProduction | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [latestSongResult, setLatestSongResult] = useState<{
    song: AiGeneratedSong;
    audioUrl: string;
  } | null>(null);
  const [latestAudioResult, setLatestAudioResult] = useState<AudioProductionResult | null>(null);
  const [latestPromptPack, setLatestPromptPack] = useState<PromptPackResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savingToFirestore, setSavingToFirestore] = useState(false);

  const [playerProduction, setPlayerProduction] = useState<CreativeProduction | null>(null);
  const [editorProductionId, setEditorProductionId] = useState<string | null>(null);
  const [contractTarget, setContractTarget] = useState<CreativeProduction | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<CreativeProduction | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const songUrlRef = useRef<string | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  useEffect(() => {
    if (initialPromptSeed?.text) {
      setPromptInput(initialPromptSeed.text);
    }
  }, [initialPromptSeed]);

  useEffect(() => {
    return () => {
      if (songUrlRef.current) URL.revokeObjectURL(songUrlRef.current);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  const activeProduction = useMemo(() => {
    if (activeId) {
      const fromUser = userProductions.find((p) => p.id === activeId);
      if (fromUser) return fromUser;
    }
    if (localPreview && (!activeId || localPreview.id === activeId)) {
      return localPreview;
    }
    return userProductions[0] || null;
  }, [activeId, userProductions, localPreview]);

  const syncedPlayerProduction = useMemo(() => {
    if (!playerProduction) return null;
    return (
      userProductions.find((p) => p.id === playerProduction.id) ||
      (localPreview?.id === playerProduction.id ? localPreview : playerProduction)
    );
  }, [playerProduction, userProductions, localPreview]);

  const syncedEditorProduction = useMemo(() => {
    if (!editorProductionId) return null;
    return (
      userProductions.find((p) => p.id === editorProductionId) ||
      (localPreview?.id === editorProductionId ? localPreview : null)
    );
  }, [editorProductionId, userProductions, localPreview]);

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setErrorMessage('No se pudo copiar al portapapeles.');
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promptInput.trim();
    if (!cleaned) {
      setErrorMessage('Escribe una palabra, una oración o un tema completo para producir.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    setActionNotice(null);

    try {
      // 1. AUDIO & VOZ IA / PODCAST
      if (mode === 'audio') {
        setGenerationStatus('Generando guion y locución WAV con IA...');
        const resp = await fetch('/api/ai/create-audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            topic: cleaned,
            audioType,
            language,
            voiceName: selectedVoice,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || 'No se pudo producir el audio con IA.');
        }

        const wavBlob = base64ToWavBlob(data.audioBase64);
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        const audioUrl = URL.createObjectURL(wavBlob);
        audioUrlRef.current = audioUrl;

        const approxDuration = Math.max(
          8,
          Math.round((data.spokenScript?.split(/\s+/).length || 80) / 2.3)
        );
        const result: AudioProductionResult = {
          id: `aud_${Date.now()}`,
          title: String(data.title || 'Audio BASA Studio'),
          genre: String(data.genre || audioType),
          summary: String(data.summary || ''),
          spokenScript: String(data.spokenScript || ''),
          voiceName: String(data.voiceName || selectedVoice),
          audioBlob: wavBlob,
          audioUrl,
          durationSec: approxDuration,
          createdAtMs: Date.now(),
        };
        setLatestAudioResult(result);
        setResultStage('audio');

        if (autoPublishToRadio) {
          setGenerationStatus('Enviando audio a la Emisora Banda A...');
          await onSaveAudioTrack(
            {
              title: result.title,
              artist: `BASA Voz IA (${result.voiceName})`,
              genre: result.genre,
              duration: approxDuration,
              lyrics: result.spokenScript,
              audioBlob: wavBlob,
            },
            true
          );
          setActionNotice(`Audio "${result.title}" publicado y sonando en Emisora Banda A.`);
        }
        return;
      }

      // 2. MÚSICA INSTRUMENTAL o CANCIÓN COMPLETA (LETRA + VOZ IA + WAV)
      if (mode === 'music' || mode === 'song') {
        const isSong = mode === 'song';
        setGenerationStatus('1/3 · Componiendo armonía, ritmo y letra con Gemini AI...');
        const composeResp = await fetch('/api/ai/compose', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: cleaned,
            genre: musicGenre === MUSIC_GENRES[0] ? '' : musicGenre,
            language,
            trendContext: isSong
              ? 'Canción completa con estribillo vocal protagonista'
              : 'Música instrumental y banda sonora cinematográfica',
          }),
        });
        const blueprint = (await composeResp.json()) as AiSongBlueprint & { error?: string };
        if (!composeResp.ok) {
          throw new Error(blueprint.error || 'Fallo al componer la obra musical.');
        }

        let vocalBase64: string | undefined;
        if (isSong && blueprint.vocalHookText) {
          setGenerationStatus('2/3 · Grabando voz principal IA...');
          try {
            const vocalResp = await fetch('/api/ai/vocal', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: blueprint.vocalHookText,
                style: blueprint.vocalStyle || `Expressive ${blueprint.genre} vocalist`,
                voiceName: selectedVoice,
              }),
            });
            if (vocalResp.ok) {
              const vData = await vocalResp.json();
              vocalBase64 = vData.audioBase64;
            }
          } catch {
            // Continue smoothly with instrumental master if TTS is busy
          }
        }

        setGenerationStatus('3/3 · Masterizando audio estéreo WAV 44.1 kHz...');
        const { blob, duration } = await renderAiSongToWav(blueprint, vocalBase64);
        if (songUrlRef.current) URL.revokeObjectURL(songUrlRef.current);
        const audioUrl = URL.createObjectURL(blob);
        songUrlRef.current = audioUrl;

        const song: AiGeneratedSong = {
          ...blueprint,
          id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          promptUsed: cleaned,
          engineLabel: isSong
            ? vocalBase64
              ? 'Canción Full · Gemini + Voz IA + WAV'
              : 'Canción Full · Gemini + WAV'
            : 'Música Instrumental · Gemini + WAV',
          hasVocal: Boolean(vocalBase64),
          duration,
          fileSize: blob.size,
          coverUrl: '/src/assets/images/basa_vinyl_night_1795431408333.jpg',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          audioBlob: blob,
        };

        await onSaveAiSong(song);
        setLatestSongResult({ song, audioUrl });
        setResultStage('song');

        if (autoPublishToRadio) {
          setGenerationStatus('Publicando tema en Radio Banda A...');
          await onPublishToRadio(song, true);
          setActionNotice(`"${song.title}" guardada y emitida en vivo en Radio Banda A.`);
        }
        return;
      }

      // 3. PROMPTS MAESTROS MULTI-IA
      if (mode === 'prompt') {
        setGenerationStatus('Diseñando paquete de Prompts Maestros multi-motor...');
        const resp = await fetch('/api/ai/generate-prompts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idea: cleaned,
            genre: musicGenre === MUSIC_GENRES[0] ? studioStyle : musicGenre,
            language,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || 'No se pudo generar el paquete de prompts.');
        }

        setLatestPromptPack(data as PromptPackResult);
        setResultStage('prompt');
        return;
      }

      // 4. SERIES, VIDEOS 5K, PELÍCULAS 5K (Multimodal si hay fotos/PDF/video/texto adjuntos)
      const prodFormat: ProductionFormat =
        mode === 'series' ? 'series' : mode === 'video' ? 'video' : 'movie';

      let data: Record<string, unknown>;
      if (attachedMedia.length > 0) {
        setGenerationStatus(
          `Analizando ${attachedMedia.length} archivo(s) con IA multimodal y creando guion 5K...`
        );
        const resp = await fetch('/api/ai/analyze-story-media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idea: cleaned,
            format: prodFormat === 'video' ? 'movie' : prodFormat,
            visualMode,
            studioStyle,
            resolution: resolution === '5K' ? '5120x2880' : resolution === '4K' ? '3840x2160' : '1920x1080',
            language,
            sceneCount: prodFormat === 'series' ? 6 : 6,
            files: attachedMedia.map((f) => ({
              name: f.name,
              mimeType: f.mimeType,
              dataBase64: f.dataBase64,
              textContent: f.textContent,
            })),
            castPresets: REAL_CAST_PRESETS,
          }),
        });
        const raw = await resp.json();
        if (!resp.ok) {
          throw new Error(raw?.error || 'No se pudo analizar el material multimedia con IA.');
        }
        data = (raw.project || raw) as Record<string, unknown>;
      } else {
        setGenerationStatus('Escribiendo guion, reparto, escenas 5K y banda sonora...');
        const resp = await fetch('/api/ai/create-production', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            promptInput: cleaned,
            format: prodFormat,
            sourceBasis,
            studioStyle,
            targetPlatform,
            resolution,
            language,
          }),
        });
        data = (await resp.json()) as Record<string, unknown>;
        if (!resp.ok) {
          throw new Error(
            (data?.error as string) || 'No se pudo generar la producción audiovisual.'
          );
        }
      }

      const uploadedPreviews = attachedMedia
        .map((m) => m.previewUrl)
        .filter((u): u is string => Boolean(u));

      const normalizedCharacters: ProductionCharacter[] = Array.isArray(data.characters)
        ? (data.characters as Array<Record<string, unknown>>).map((c, idx) => ({
            name: String(c.name || `Personaje ${idx + 1}`),
            role: String(c.role || 'Reparto'),
            description: String(c.description || ''),
            avatarUrl:
              typeof c.avatarUrl === 'string' && c.avatarUrl
                ? c.avatarUrl
                : uploadedPreviews[idx % Math.max(1, uploadedPreviews.length)],
            cartoonTone: typeof c.cartoonTone === 'string' ? c.cartoonTone : undefined,
          }))
        : [];

      const normalizedScenes: ProductionScene[] = Array.isArray(data.scenes)
        ? (data.scenes as Array<Record<string, unknown>>).map((sc, idx) => ({
            index: idx + 1,
            title: String(sc.title || `Escena ${idx + 1}`),
            durationLabel: String(sc.durationLabel || `0${idx + 1}:30`),
            durationSec: typeof sc.durationSec === 'number' ? sc.durationSec : 15,
            visualDescription: String(sc.visualDescription || sc.description || ''),
            cameraAndLighting: String(
              sc.cameraAndLighting ||
                `${sc.camera || '5K Anamórfico'} · ${sc.lighting || 'Iluminación de estudio'}`
            ),
            dialogue: String(sc.dialogue || sc.narrationText || ''),
            narrationText: String(sc.narrationText || sc.dialogue || ''),
            imageUrl:
              typeof sc.imageUrl === 'string' && sc.imageUrl
                ? sc.imageUrl
                : uploadedPreviews[idx % Math.max(1, uploadedPreviews.length)],
            visualMode:
              sc.visualMode === 'cartoon' || visualMode === 'cartoon' ? 'cartoon' : 'cinema',
            accentColor: String(sc.accentColor || '#F59E0B'),
          }))
        : [];

      const generatedId = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const draft: Omit<
        CreativeProduction,
        | 'ownerId'
        | 'ownerName'
        | 'contractSigned'
        | 'isPaid'
        | 'licenseTier'
        | 'isPublicCatalog'
        | 'createdAtMs'
        | 'updatedAtMs'
      > = {
        id: generatedId,
        format: prodFormat,
        sourceBasis,
        studioStyle:
          visualMode === 'cartoon'
            ? 'BASA Muñequito 2D · Guía Animada'
            : studioStyle,
        targetPlatform,
        resolution,
        visualMode,
        allowDirectDownload: true,
        promptInput: cleaned,
        title: String(data.title || 'Producción Original BASA'),
        genre: String(data.genre || 'Cine & Música'),
        rating: String(data.rating || '+13'),
        logline: String(data.logline || 'Una obra original creada en BASA Espacio Creativo.'),
        synopsis: String(data.synopsis || ''),
        lyrics: String(data.lyrics || ''),
        soundtrackPrompt: String(data.soundtrackPrompt || data.soundtrack || ''),
        bpm: Number(data.bpm || 108),
        drumStyle: (data.drumStyle as DrumStyle) || 'pop',
        chordProgression: Array.isArray(data.chordProgression)
          ? (data.chordProgression as number[][])
          : [[57, 60, 64, 67]],
        bassNotes: Array.isArray(data.bassNotes)
          ? (data.bassNotes as number[])
          : [45, 45, 41, 41, 43, 43, 40, 40],
        melodyNotes: Array.isArray(data.melodyNotes)
          ? (data.melodyNotes as number[])
          : [69, 72, 76, 74, 72, 69, 67, 69, 72, 76, 79, 76, 74, 72, 71, 69],
        characters: normalizedCharacters,
        scenes: normalizedScenes,
      };

      if (user) {
        await onCreateProduction(draft);
        setLocalPreview(null);
        setActiveId(generatedId);
      } else {
        setLocalPreview({
          ...draft,
          ownerId: 'guest',
          ownerName: 'Visitante (Sin guardar)',
          allowDirectDownload: true,
          contractSigned: false,
          isPaid: false,
          licenseTier: 'none',
          isPublicCatalog: false,
          createdAtMs: Date.now(),
          updatedAtMs: Date.now(),
        });
        setActiveId(generatedId);
      }
      setResultStage('cinema');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error produciendo tu obra con IA.'
      );
    } finally {
      setIsGenerating(false);
      setGenerationStatus('');
    }
  };

  const handleSaveSongOrAudioToFirestore = async (
    kind: 'song' | 'audio' | 'prompt'
  ) => {
    if (!user) {
      await onSignIn();
      return;
    }
    setSavingToFirestore(true);
    setErrorMessage(null);
    try {
      const id = `prod_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      if (kind === 'song' && latestSongResult) {
        const s = latestSongResult.song;
        await onCreateProduction({
          id,
          format: 'music',
          sourceBasis: 'original',
          studioStyle: s.engineLabel,
          targetPlatform: 'Spotify, YouTube & Radio BASA',
          resolution: '5K',
          promptInput: s.promptUsed,
          title: s.title,
          genre: s.genre,
          rating: 'ATP',
          logline: `${s.mood} · ${s.bpm} BPM · ${s.musicalKey}`,
          synopsis: s.youtubeDescription || s.socialCaption,
          lyrics: s.lyrics,
          soundtrackPrompt: s.sunoPrompt,
          bpm: s.bpm,
          drumStyle: s.drumStyle,
          chordProgression: s.chordProgression,
          bassNotes: s.bassNotes,
          melodyNotes: s.melodyNotes,
          characters: [{ name: s.artist, role: 'Intérprete', description: s.vocalStyle }],
          scenes: [
            {
              index: 1,
              title: 'Master Musical Estéreo',
              durationLabel: `${Math.round(s.duration)}s`,
              visualDescription: s.socialCaption || s.sunoPrompt,
              cameraAndLighting: 'Visualizador de estudio 5K',
              dialogue: s.vocalHookText || s.lyrics.slice(0, 180),
              accentColor: '#e11d48',
            },
          ],
        });
        setActiveId(id);
        setResultStage('cinema');
        setActionNotice(`"${s.title}" guardado en tu histórico privado Firestore.`);
      } else if (kind === 'audio' && latestAudioResult) {
        const a = latestAudioResult;
        await onCreateProduction({
          id,
          format: 'music',
          sourceBasis: 'original',
          studioStyle: `Audio & Voz IA (${a.voiceName})`,
          targetPlatform: 'Podcast, Radio & Streaming',
          resolution: '5K',
          promptInput: promptInput.trim() || a.title,
          title: a.title,
          genre: a.genre,
          rating: 'ATP',
          logline: a.summary || 'Producción de Audio y Locución IA',
          synopsis: a.summary,
          lyrics: a.spokenScript,
          soundtrackPrompt: `Locución ${a.voiceName} · ${a.genre}`,
          bpm: 96,
          drumStyle: 'lofi',
          chordProgression: [[57, 60, 64, 67]],
          bassNotes: [45, 45, 41, 41, 43, 43, 40, 40],
          melodyNotes: [69, 72, 76, 74, 72, 69, 67, 69],
          characters: [{ name: a.voiceName, role: 'Locutor IA', description: a.genre }],
          scenes: [
            {
              index: 1,
              title: 'Guion Locutado WAV',
              durationLabel: `${a.durationSec}s`,
              visualDescription: a.summary,
              cameraAndLighting: 'Cabina de Radio Digital',
              dialogue: a.spokenScript,
              accentColor: '#f59e0b',
            },
          ],
        });
        setActiveId(id);
        setResultStage('cinema');
        setActionNotice(`Audio "${a.title}" guardado en tu histórico privado Firestore.`);
      } else if (kind === 'prompt' && latestPromptPack) {
        const p = latestPromptPack;
        await onCreateProduction({
          id,
          format: 'music',
          sourceBasis: 'original',
          studioStyle: 'Paquete Prompts Maestros Multi-IA',
          targetPlatform: 'Suno, Mureka, Veo 5K & Netflix',
          resolution: '5K',
          promptInput: p.idea,
          title: `Prompts: ${p.title}`,
          genre: p.genre,
          rating: 'ATP',
          logline: p.seriesMovieLogline,
          synopsis: `Video 5K: ${p.video5kPrompt}\n\nPortada: ${p.coverArtPrompt}`,
          lyrics: p.songLyricsHook,
          soundtrackPrompt: p.sunoMurekaPrompt,
          bpm: 112,
          drumStyle: 'pop',
          chordProgression: [[57, 60, 64, 67]],
          bassNotes: [45, 45, 41, 41, 43, 43, 40, 40],
          melodyNotes: [69, 72, 76, 74, 72, 69, 67, 69],
          characters: [],
          scenes: [
            {
              index: 1,
              title: 'Prompt Video 5K / Veo / Sora',
              durationLabel: '5K HD',
              visualDescription: p.video5kPrompt,
              cameraAndLighting: p.coverArtPrompt,
              dialogue: p.audioPodcastPrompt,
              accentColor: '#38bdf8',
            },
          ],
        });
        setActiveId(id);
        setResultStage('cinema');
        setActionNotice(`Paquete de prompts "${p.title}" guardado en tu histórico.`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'No se pudo guardar en tu histórico.');
    } finally {
      setSavingToFirestore(false);
    }
  };

  const handleSaveGuestPreviewToAccount = async () => {
    if (!localPreview) return;
    if (!user) {
      await onSignIn();
      return;
    }
    const {
      ownerId: _o,
      ownerName: _on,
      contractSigned: _cs,
      isPaid: _ip,
      licenseTier: _lt,
      isPublicCatalog: _ipc,
      createdAtMs: _cm,
      updatedAtMs: _um,
      ...draft
    } = localPreview;
    await onCreateProduction(draft);
    setLocalPreview(null);
    setActiveId(draft.id);
  };

  const handleLoadFeaturedMovieModel = async (openEditorImmediately = true) => {
    setErrorMessage(null);
    setSeedingFeatured(true);
    setMode('movie');
    setPromptInput(SPEAKERS_2020_STORY_TEXT);
    setSourceBasis('real_history');
    try {
      if (user) {
        const existing = userProductions.find(
          (p) => p.id === 'pelicula_modelo_del_bloque_a_la_voz'
        );
        if (existing) {
          setActiveId(existing.id);
          setResultStage('cinema');
          if (openEditorImmediately) setEditorProductionId(existing.id);
          return;
        }
        const draft = createSpeakers2020MovieDraft();
        await onCreateProduction(draft);
        setLocalPreview(null);
        setActiveId(draft.id);
        setResultStage('cinema');
        if (openEditorImmediately) setEditorProductionId(draft.id);
      } else {
        const preview = createSpeakers2020GuestPreview();
        setLocalPreview(preview);
        setActiveId(preview.id);
        setResultStage('cinema');
        if (openEditorImmediately) setEditorProductionId(preview.id);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo cargar la película modelo online.'
      );
    } finally {
      setSeedingFeatured(false);
    }
  };

  const handleOpenBuiltInStoryProject = async (
    project: BasaEstrenoProject,
    openPlayerDirectly = true
  ) => {
    setErrorMessage(null);
    setMode(project.format === 'series' ? 'series' : 'movie');
    setVisualMode(project.visualMode || 'cinema');
    setPromptInput(project.synopsis);
    setSourceBasis('real_history');

    const preview = convertEstrenoToGuestPreview(project);
    if (user) {
      const existing = userProductions.find((p) => p.id === project.id);
      if (existing) {
        const enriched = { ...existing, allowDirectDownload: true };
        setActiveId(existing.id);
        setResultStage('cinema');
        if (openPlayerDirectly) setPlayerProduction(enriched);
        return;
      }
      try {
        const draft = convertEstrenoToProductionDraft(project, project.id);
        await onCreateProduction(draft);
        setLocalPreview(null);
        setActiveId(draft.id);
        setResultStage('cinema');
        if (openPlayerDirectly) setPlayerProduction(preview);
        return;
      } catch {
        // Fallback to instant playable guest preview if offline
      }
    }
    setLocalPreview(preview);
    setActiveId(preview.id);
    setResultStage('cinema');
    if (openPlayerDirectly) setPlayerProduction(preview);
  };

  const handleSaveProductionEdits = async (
    target: CreativeProduction,
    updates: ProductionUpdateFields
  ) => {
    if (target.ownerId === 'guest' || !user) {
      setLocalPreview((prev) => {
        if (!prev || prev.id !== target.id) return prev;
        return {
          ...prev,
          ...updates,
          scenes: updates.scenes || prev.scenes,
          characters: updates.characters || prev.characters,
          updatedAtMs: Date.now(),
        };
      });
      return;
    }
    await onUpdateProduction(target, updates);
  };

  const handleQuickDeleteScene = async (prod: CreativeProduction, sceneIdx: number) => {
    const nextScenes = prod.scenes
      .filter((_, i) => i !== sceneIdx)
      .map((sc, i) => ({ ...sc, index: i + 1 }));
    await handleSaveProductionEdits(prod, {
      title: prod.title,
      genre: prod.genre,
      rating: prod.rating,
      logline: prod.logline,
      synopsis: prod.synopsis,
      lyrics: prod.lyrics,
      soundtrackPrompt: prod.soundtrackPrompt,
      studioStyle: prod.studioStyle,
      targetPlatform: prod.targetPlatform,
      resolution: prod.resolution,
      bpm: prod.bpm,
      drumStyle: prod.drumStyle,
      characters: prod.characters,
      scenes: nextScenes,
    });
  };

  const handleToggleCatalog = async (prod: CreativeProduction) => {
    if (!user || prod.ownerId !== user.uid) return;
    setPublishingId(prod.id);
    try {
      await onTogglePublic(prod, !prod.isPublicCatalog);
    } finally {
      setPublishingId(null);
    }
  };

  const activeEngineMeta = ENGINE_MODES.find((e) => e.id === mode)!;

  return (
    <div className="space-y-6">
      {/* Studio Account Banner (Segregated Per-User History) */}
      <section className="rounded-xl border border-white/10 bg-[#121722] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="text-amber-300 font-semibold">Estudio Integral 7-en-1</span>
            <span aria-hidden="true">·</span>
            <span>Audio, Música, Canciones, Prompts, Series, Videos y Películas 5K</span>
          </div>
          <h2 className="font-display text-xl font-bold text-white tracking-tight">
            {user
              ? `Estudio privado de ${user.displayName || user.email}`
              : 'Crea Audio, Música, Canciones, Prompts, Series, Videos y Películas'}
          </h2>
          <p className="text-xs text-slate-400">
            {user
              ? `Histórico personal segregado activo (${userProductions.length} obras guardadas en Firestore).`
              : 'Produce al instante con IA o regístrate para guardar tu histórico personal, firmar derechos y exportar 5K.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenBuiltInStoryProject(HISTORIA_COMPLETA_BALDERA_PROJECT, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Mi Historia Completa (10 Cap.)</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenBuiltInStoryProject(SERIE_MUNEQUITO_GUIA_PROJECT, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Guía Muñequito 2D</span>
          </button>

          <button
            type="button"
            disabled={seedingFeatured}
            onClick={() => handleLoadFeaturedMovieModel(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {seedingFeatured ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Film className="w-3.5 h-3.5" />
            )}
            <span>
              {user
                ? 'Película Modelo (Pg 169-171)'
                : 'Película Modelo (Pg 169-171)'}
            </span>
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium whitespace-nowrap">
                <UserCheck className="w-4 h-4" />
                <span>Cuenta Verificada</span>
              </span>
              <button
                type="button"
                onClick={onOpenCinemaVault}
                className="px-4 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver Cine y Series 5K
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Registrarse / Iniciar Sesión</span>
            </button>
          )}
        </div>
      </section>

      {/* 7-Engine Mode Selector Strip */}
      <section className="rounded-xl border border-white/10 bg-[#121722] p-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {ENGINE_MODES.map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setErrorMessage(null);
                  if (item.id === 'audio' && latestAudioResult) setResultStage('audio');
                  else if ((item.id === 'music' || item.id === 'song') && latestSongResult)
                    setResultStage('song');
                  else if (item.id === 'prompt' && latestPromptPack) setResultStage('prompt');
                  else if (
                    (item.id === 'series' || item.id === 'video' || item.id === 'movie') &&
                    activeProduction
                  ) {
                    setResultStage('cinema');
                  }
                }}
                className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-rose-600/20 border-rose-500 text-white'
                    : 'bg-[#0B0E14] border-white/8 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-rose-400' : 'text-amber-300'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">{item.shortDesc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Creation Console + Live Production Output Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Creation Parameters & Prompt */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-xl border border-white/10 bg-[#121722] p-5 space-y-5"
        >
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Clapperboard className="w-4 h-4 text-rose-400" />
              <span>Motor: {activeEngineMeta.label}</span>
            </h3>
            <p className="text-xs text-slate-400">
              {mode === 'audio' &&
                'Escribe el tema o texto base para producir un guion hablado y audio WAV real listo para radio o podcast.'}
              {mode === 'music' &&
                'Describe una emoción, escena o género para componer música instrumental estéreo 44.1 kHz.'}
              {mode === 'song' &&
                'Escribe una palabra o historia para generar letra original, voz cantada IA y pista WAV lista para emitir.'}
              {mode === 'prompt' &&
                'Convierte cualquier idea en prompts maestros listos para Suno, Mureka, Audio, Video 5K y Cine.'}
              {(mode === 'series' || mode === 'video' || mode === 'movie') &&
                'Escribe una palabra, una oración o una historia completa para generar guion, personajes, escenas 5K y banda sonora.'}
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">
              Tu palabra, oración, letra o historia completa
            </label>
            <textarea
              rows={4}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ej: 'Relámpago', o 'Canción tropical sobre volver a empezar', o historia completa para película 5K..."
              className="w-full rounded-lg bg-[#0B0E14] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SEEDS.map((seed, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setMode(seed.mode);
                    setPromptInput(seed.text);
                  }}
                  className="text-[11px] text-slate-400 hover:text-amber-300 bg-[#0B0E14] border border-white/8 px-2.5 py-1 rounded-md text-left truncate max-w-full cursor-pointer"
                >
                  {seed.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode-Specific Parameter Controls */}
          {mode === 'audio' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Formato de Audio</label>
                <select
                  value={audioType}
                  onChange={(e) => setAudioType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                >
                  {AUDIO_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Voz Locutor IA</label>
                <select
                  value={selectedVoice}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {(mode === 'music' || mode === 'song') && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Género Musical</label>
                  <select
                    value={musicGenre}
                    onChange={(e) => setMusicGenre(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                  >
                    {MUSIC_GENRES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                {mode === 'song' ? (
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Voz Cantante IA</label>
                    <select
                      value={selectedVoice}
                      onChange={(e) => setSelectedVoice(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Idioma de Obra</label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                    >
                      <option value="Español">Español</option>
                      <option value="Inglés">Inglés</option>
                      <option value="Bilingüe Español / Inglés">Bilingüe ES/EN</option>
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          {(mode === 'audio' || mode === 'music' || mode === 'song') && (
            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoPublishToRadio}
                onChange={(e) => setAutoPublishToRadio(e.target.checked)}
                className="rounded border-white/20 bg-[#0B0E14] accent-rose-600"
              />
              <span>Publicar y emitir automáticamente en Radio Banda A al terminar</span>
            </label>
          )}

          {mode === 'prompt' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Enfoque / Género</label>
                <select
                  value={musicGenre}
                  onChange={(e) => setMusicGenre(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                >
                  {MUSIC_GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Idioma Principal</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                >
                  <option value="Español">Español</option>
                  <option value="Inglés">Inglés</option>
                  <option value="Bilingüe Español / Inglés">Bilingüe ES/EN</option>
                </select>
              </div>
            </div>
          )}

          {(mode === 'series' || mode === 'video' || mode === 'movie') && (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  Origen Narrativo (Historia, Mito o Real)
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {SOURCE_OPTIONS.map((src) => {
                    const active = sourceBasis === src.id;
                    return (
                      <button
                        key={src.id}
                        type="button"
                        onClick={() => setSourceBasis(src.id)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500/12 border-amber-400/60 text-white'
                            : 'bg-[#0B0E14] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span className="font-medium whitespace-nowrap">{src.label}</span>
                        <span className="text-[11px] text-slate-400 truncate ml-2">{src.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Sello / Estilo de Estudio</label>
                  <select
                    value={studioStyle}
                    onChange={(e) => setStudioStyle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                  >
                    {STUDIO_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Plataforma de Estreno</label>
                  <select
                    value={targetPlatform}
                    onChange={(e) => setTargetPlatform(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                  >
                    {TARGET_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Calidad Máster</label>
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as VideoResolution)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                  >
                    <option value="5K">5K High HD (5120×2880)</option>
                    <option value="4K">4K Ultra HD (3840×2160)</option>
                    <option value="1080p">Full HD (1920×1080)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Idioma de Obra</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                  >
                    <option value="Español">Español</option>
                    <option value="Inglés">Inglés</option>
                    <option value="Bilingüe Español / Inglés">Bilingüe ES/EN</option>
                  </select>
                </div>
              </div>

              {/* Modo Visual & Subida Multimodal */}
              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Modo Visual de Render 5K</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setVisualMode('cinema')}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                        visualMode === 'cinema'
                          ? 'bg-rose-600/20 border-rose-500 text-white'
                          : 'bg-[#0B0E14] border-white/10 text-slate-300'
                      }`}
                    >
                      Cine Realista 5K
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisualMode('cartoon')}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                        visualMode === 'cartoon'
                          ? 'bg-emerald-600/20 border-emerald-500 text-white'
                          : 'bg-[#0B0E14] border-white/10 text-slate-300'
                      }`}
                    >
                      Muñequito 2D (Guía)
                    </button>
                  </div>
                </div>

                <div className="rounded-lg bg-[#0B0E14] border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-300">
                      Fotos reales, Video, PDF o Guion TXT (Opcional)
                    </span>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-semibold text-white cursor-pointer">
                      <Paperclip className="w-3 h-3" />
                      <span>{mediaBusy ? 'Cargando...' : 'Adjuntar Archivos'}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,application/pdf,video/mp4,video/webm,.txt,.md"
                        className="hidden"
                        onChange={async (e) => {
                          if (!e.target.files?.length) return;
                          setMediaBusy(true);
                          try {
                            const items = await prepareStoryMediaFiles(e.target.files);
                            setAttachedMedia((prev) => [...prev, ...items].slice(0, 6));
                          } finally {
                            setMediaBusy(false);
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                  </div>
                  {attachedMedia.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {attachedMedia.map((item) => (
                        <div
                          key={item.id}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/6 border border-white/10 text-[11px] text-slate-200 max-w-full"
                        >
                          {item.previewUrl && (
                            <img
                              src={item.previewUrl}
                              alt={item.name}
                              className="w-4 h-4 rounded object-cover shrink-0"
                            />
                          )}
                          <span className="truncate max-w-[130px]">{item.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setAttachedMedia((prev) => prev.filter((x) => x.id !== item.id))
                            }
                            className="text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {errorMessage && (
            <p className="text-xs text-rose-400 leading-relaxed">{errorMessage}</p>
          )}
          {actionNotice && (
            <p className="text-xs text-emerald-400 leading-relaxed">{actionNotice}</p>
          )}

          <button
            type="submit"
            disabled={isGenerating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{generationStatus || 'Produciendo con IA...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>
                  {mode === 'audio' && 'Producir Audio & Voz WAV Online'}
                  {mode === 'music' && 'Componer Música Instrumental WAV'}
                  {mode === 'song' && 'Crear Canción Completa (Letra + Voz + WAV)'}
                  {mode === 'prompt' && 'Generar Paquete de Prompts Maestros'}
                  {mode === 'series' && 'Crear Serie Completa 5K Online'}
                  {mode === 'video' && 'Crear Video Musical / 5K Online'}
                  {mode === 'movie' && 'Crear Película Completa 5K Online'}
                </span>
              </>
            )}
          </button>
        </form>

        {/* Right: Active Result Stage + User History */}
        <div className="lg:col-span-7 space-y-5">
          {/* Result Stage: AUDIO & VOZ */}
          {resultStage === 'audio' && latestAudioResult && (
            <div className="rounded-xl border border-white/10 bg-[#121722] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                    <Mic className="w-3.5 h-3.5" />
                    <span>Audio &amp; Voz IA · {latestAudioResult.genre}</span>
                    <span className="text-slate-500">· Voz {latestAudioResult.voiceName}</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {latestAudioResult.title}
                  </h3>
                  {latestAudioResult.summary && (
                    <p className="text-xs text-slate-300">{latestAudioResult.summary}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onSaveAudioTrack(
                        {
                          title: latestAudioResult.title,
                          artist: `BASA Voz IA (${latestAudioResult.voiceName})`,
                          genre: latestAudioResult.genre,
                          duration: latestAudioResult.durationSec,
                          lyrics: latestAudioResult.spokenScript,
                          audioBlob: latestAudioResult.audioBlob,
                        },
                        true
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Emitir en Radio Banda A</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlobFile(
                        latestAudioResult.audioBlob,
                        `${latestAudioResult.title.replace(/\s+/g, '_')}.wav`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar WAV</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingToFirestore}
                    onClick={() => handleSaveSongOrAudioToFirestore('audio')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>{user ? 'Guardar en Histórico' : 'Entrar y Guardar'}</span>
                  </button>
                </div>
              </div>

              <audio controls src={latestAudioResult.audioUrl} className="w-full" />

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-300">Guion Locutado</h4>
                <p className="text-xs text-slate-300 leading-relaxed bg-[#0B0E14] border border-white/8 rounded-lg p-3.5 whitespace-pre-line">
                  {latestAudioResult.spokenScript}
                </p>
              </div>
            </div>
          )}

          {/* Result Stage: MÚSICA / CANCIÓN */}
          {resultStage === 'song' && latestSongResult && (
            <div className="rounded-xl border border-white/10 bg-[#121722] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-semibold">
                    <Music className="w-3.5 h-3.5" />
                    <span>{latestSongResult.song.engineLabel}</span>
                    <span className="text-slate-500">·</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {latestSongResult.song.bpm} BPM · {latestSongResult.song.musicalKey}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {latestSongResult.song.title}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {latestSongResult.song.artist} · {latestSongResult.song.genre} ·{' '}
                    {latestSongResult.song.mood}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPublishToRadio(latestSongResult.song, true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Emitir en Radio Banda A</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlobFile(
                        latestSongResult.song.audioBlob,
                        `${latestSongResult.song.title.replace(/\s+/g, '_')}.wav`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar WAV</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingToFirestore}
                    onClick={() => handleSaveSongOrAudioToFirestore('song')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>{user ? 'Guardar en Histórico' : 'Entrar y Guardar'}</span>
                  </button>
                </div>
              </div>

              <audio controls src={latestSongResult.audioUrl} className="w-full" />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-rose-300">Letra Completa</h4>
                  <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans leading-relaxed max-h-56 overflow-y-auto bg-[#0B0E14] border border-white/8 rounded-lg p-3">
                    {latestSongResult.song.lyrics}
                  </pre>
                </div>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-amber-300">
                        Prompt Suno / Mureka
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText('suno', latestSongResult.song.sunoPrompt)
                        }
                        className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'suno' ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Copiar</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 bg-[#0B0E14] border border-white/8 rounded-lg p-3 leading-relaxed">
                      {latestSongResult.song.sunoPrompt}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-semibold text-slate-300">Título Viral YouTube</h4>
                    <p className="text-xs text-slate-400 bg-[#0B0E14] border border-white/8 rounded-lg p-3">
                      {latestSongResult.song.youtubeTitle}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Result Stage: PROMPTS MAESTROS */}
          {resultStage === 'prompt' && latestPromptPack && (
            <div className="rounded-xl border border-white/10 bg-[#121722] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Paquete de Prompts Maestros Multi-IA · {latestPromptPack.genre}</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {latestPromptPack.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPromptInput(latestPromptPack.sunoMurekaPrompt);
                      setMode('song');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>Producir Canción</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPromptInput(latestPromptPack.seriesMovieLogline);
                      setMode('movie');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Llevar a Película 5K</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingToFirestore}
                    onClick={() => handleSaveSongOrAudioToFirestore('prompt')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>{user ? 'Guardar Pack' : 'Entrar y Guardar'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  {
                    key: 'p_suno',
                    label: 'Prompt Música (Suno / Mureka / Gemini)',
                    value: latestPromptPack.sunoMurekaPrompt,
                  },
                  {
                    key: 'p_video',
                    label: 'Prompt Video 5K (Veo / Sora / Runway)',
                    value: latestPromptPack.video5kPrompt,
                  },
                  {
                    key: 'p_audio',
                    label: 'Prompt Audio / Locución / Podcast',
                    value: latestPromptPack.audioPodcastPrompt,
                  },
                  {
                    key: 'p_cover',
                    label: 'Prompt Portada / Póster 5K',
                    value: latestPromptPack.coverArtPrompt,
                  },
                  {
                    key: 'p_hook',
                    label: 'Estribillo Listo para Cantar',
                    value: latestPromptPack.songLyricsHook,
                  },
                  {
                    key: 'p_cine',
                    label: 'Logline Serie / Película Netflix',
                    value: latestPromptPack.seriesMovieLogline,
                  },
                ].map((card) => (
                  <div
                    key={card.key}
                    className="rounded-lg bg-[#0B0E14] border border-white/8 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-300">{card.label}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyText(card.key, card.value)}
                        className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === card.key ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Copiar</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              {latestPromptPack.viralTags?.length > 0 && (
                <div className="text-xs text-slate-400 pt-1">
                  <span className="font-semibold text-slate-300">Etiquetas SEO: </span>
                  {latestPromptPack.viralTags.join(' · ')}
                </div>
              )}
            </div>
          )}

          {/* Result Stage: CINE / SERIES / VIDEO 5K (or Empty State when no production selected yet) */}
          {resultStage === 'cinema' && !activeProduction && (
            <div className="rounded-xl border border-white/10 bg-[#121722] p-8 text-center space-y-4">
              <Sparkles className="w-10 h-10 text-amber-300 mx-auto" />
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-white">
                  Estudio Integral en Producción Listo (7 Motores Activos)
                </h3>
                <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                  Selecciona arriba entre Audio &amp; Voz, Música, Canciones, Prompts, Series, Videos 5K
                  o Películas 5K, escribe tu idea a la izquierda y produce al instante en vivo.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleLoadFeaturedMovieModel(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Abrir Película Modelo (Pg 169-171)</span>
                </button>
              </div>
            </div>
          )}

          {resultStage === 'cinema' && activeProduction && (
            <div className="rounded-xl border border-white/10 bg-[#121722] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/8 pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="text-amber-300 font-semibold">
                      {activeProduction.studioStyle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeProduction.format.toUpperCase()}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeProduction.resolution} High HD</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activeProduction.bpm} BPM</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white text-balance">
                    {activeProduction.title}
                  </h3>
                  <p className="text-xs text-slate-300">{activeProduction.logline}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditorProductionId(activeProduction.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar Escenas &amp; Obra</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPlayerProduction(activeProduction)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Proyectar 5K Online</span>
                  </button>
                </div>
              </div>

              {/* Guest Preview Notice OR Legal Contract + Paid Download Status */}
              {activeProduction.ownerId === 'guest' ? (
                <div className="rounded-lg bg-[#0B0E14] border border-amber-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-amber-300">
                      Vista previa temporal (aún no guardada en tu histórico personal)
                    </p>
                    <p className="text-xs text-slate-400">
                      Inicia sesión para guardar esta producción en tu archivo privado, firmar derechos y habilitar descargas 5K.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveGuestPreviewToAccount}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{user ? 'Guardar en Mi Histórico' : 'Entrar y Guardar'}</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-lg bg-[#0B0E14] border border-white/10 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        {activeProduction.contractSigned && activeProduction.isPaid ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            <span>Derechos Cedidos y Descarga 5K Habilitada</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-4 h-4 text-amber-400" />
                            <span>Descarga Protegida: Requiere Contrato de Derechos y Pago</span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {activeProduction.contractSigned
                          ? `Contrato firmado por ${activeProduction.contractSignerName} (${activeProduction.contractHash})`
                          : 'Contrato pendiente de firma'}
                        <span aria-hidden="true"> · </span>
                        {activeProduction.isPaid
                          ? `Licencia pagada (${activeProduction.licenseTier})`
                          : 'Pago pendiente para descargar'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!activeProduction.contractSigned && (
                        <button
                          type="button"
                          onClick={() => setContractTarget(activeProduction)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <FileSignature className="w-3.5 h-3.5" />
                          <span>1. Firmar Cesión de Derechos</span>
                        </button>
                      )}

                      {!activeProduction.isPaid && (
                        <button
                          type="button"
                          onClick={() => setPaymentTarget(activeProduction)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>2. Activar Gratis o Licencia</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={publishingId === activeProduction.id}
                        onClick={() => handleToggleCatalog(activeProduction)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          activeProduction.isPublicCatalog
                            ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-white/6 border-white/10 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>
                          {activeProduction.isPublicCatalog
                            ? 'En Cartelera Online 5K'
                            : 'Publicar en Cartelera 5K'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Synopsis & Soundtrack Lyrics */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-amber-300">Sinopsis &amp; Argumento</h4>
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                    {activeProduction.synopsis}
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-rose-300">
                    Tema Musical Original ({activeProduction.genre})
                  </h4>
                  <p className="text-xs text-slate-400 italic">
                    {activeProduction.soundtrackPrompt}
                  </p>
                  <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto bg-[#0B0E14] rounded-lg p-3 border border-white/8">
                    {activeProduction.lyrics}
                  </pre>
                </div>
              </div>

              {/* Episodes / Scenes List */}
              <div className="space-y-2.5 pt-2 border-t border-white/8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-white">
                    {activeProduction.format === 'series'
                      ? `Episodios Generados (${activeProduction.scenes.length})`
                      : `Escenas de Producción (${activeProduction.scenes.length})`}
                  </h4>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400">
                      {activeProduction.characters.length} personajes principales
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditorProductionId(activeProduction.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar / Ampliar Escenas</span>
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeProduction.scenes.map((sc, idx) => (
                    <div
                      key={`${sc.index}-${idx}`}
                      className="rounded-lg bg-[#0B0E14] border border-white/8 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white truncate">
                          {idx + 1}. {sc.title}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono tabular-nums text-slate-400">
                            {sc.durationLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditorProductionId(activeProduction.id)}
                            title="Editar escena"
                            className="p-1 rounded text-slate-400 hover:text-amber-300 hover:bg-white/8 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickDeleteScene(activeProduction, idx)}
                            title="Borrar escena"
                            className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-white/8 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-2">
                        {sc.visualDescription}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Segregated User History Quick Strip */}
          {user && userProductions.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-amber-300" />
                  <span>Tu Histórico Personal ({userProductions.length})</span>
                </h4>
                <button
                  type="button"
                  onClick={onOpenCinemaVault}
                  className="text-xs text-rose-400 hover:text-rose-300 font-medium cursor-pointer"
                >
                  Abrir Módulo Cine y Series 5K
                </button>
              </div>
              <div className="divide-y divide-white/8">
                {userProductions.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveId(item.id);
                        setResultStage('cinema');
                      }}
                      className="min-w-0 text-left hover:text-rose-300 cursor-pointer"
                    >
                      <p className="font-semibold text-white truncate">{item.title}</p>
                      <p className="text-slate-400 truncate">
                        {item.format.toUpperCase()} · {item.studioStyle} · {item.resolution} ·{' '}
                        {item.contractSigned ? 'Contrato OK' : 'Sin contrato'} ·{' '}
                        {item.isPaid ? 'Descarga Libre' : 'Bloqueado sin pago'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlayerProduction(item)}
                      className="px-3 py-1.5 rounded-md bg-white/8 hover:bg-white/12 text-xs text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Abrir 5K
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {syncedPlayerProduction && (
        <CinemaPlayerModal
          production={syncedPlayerProduction}
          isOwner={Boolean(user && syncedPlayerProduction.ownerId === user.uid)}
          onOpenContract={() => setContractTarget(syncedPlayerProduction)}
          onOpenPayment={() => setPaymentTarget(syncedPlayerProduction)}
          onClose={() => setPlayerProduction(null)}
        />
      )}

      {contractTarget && (
        <CopyrightContractModal
          production={contractTarget}
          defaultSignerName={user?.displayName || ''}
          onSign={(signerName, docId, hash) =>
            onSignContract(contractTarget, signerName, docId, hash)
          }
          onClose={() => setContractTarget(null)}
        />
      )}

      {paymentTarget && (
        <PaymentGateModal
          production={paymentTarget}
          onUnlock={(tier, amountUsd, methodLabel) =>
            onUnlockPayment(paymentTarget, tier, amountUsd, methodLabel)
          }
          onClose={() => setPaymentTarget(null)}
        />
      )}

      {syncedEditorProduction && (
        <ProductionFullEditor
          production={syncedEditorProduction}
          isOwner={Boolean(user && syncedEditorProduction.ownerId === user.uid)}
          isGuestPreview={syncedEditorProduction.ownerId === 'guest'}
          onSave={handleSaveProductionEdits}
          onDelete={
            user && syncedEditorProduction.ownerId === user.uid
              ? async (id) => {
                  await onDeleteProduction(id);
                  setActiveId(null);
                }
              : undefined
          }
          onOpenPlayer={(preview) => {
            if (preview.ownerId === 'guest') {
              setLocalPreview(preview);
            }
            setPlayerProduction(preview);
          }}
          onClose={() => setEditorProductionId(null)}
        />
      )}
    </div>
  );
};
