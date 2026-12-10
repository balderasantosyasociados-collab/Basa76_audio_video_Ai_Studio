import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Clapperboard,
  Play,
  Film,
  Tv,
  FolderOpen,
  FileText,
  Sparkles,
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  Pencil,
  Save,
  Radio,
  Cloud,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Wand2,
  Layers,
  Code2,
  Upload,
  Image as ImageIcon,
  Users,
} from 'lucide-react';
import {
  AiGeneratedSong,
  BasaEstrenoProject,
  BasaEstrenoScene,
  CreativeProduction,
  NavSection,
} from '../types/radio';
import {
  BASA_DEFAULT_PROJECTS,
  BASA_ESTRENO_FOLDERS,
  BASA_ESTRENO_PATTERNS,
  EL_LAPIZ_DE_CAL_PROJECT,
  HISTORIA_COMPLETA_BALDERA_PROJECT,
  REAL_CAST_PRESETS,
  SERIE_MUNEQUITO_GUIA_PROJECT,
  buildCinematicPrompt,
  buildPythonEstrenoScript,
  buildScreenplayOutlineText,
  convertEstrenoToGuestPreview,
  convertEstrenoToProductionDraft,
  convertEstrenoToSongBlueprint,
} from '../utils/basaEstrenoPattern';
import { CreativeProductionDraft } from '../utils/featuredStoryMovie';
import { renderAiSongToWav } from '../utils/aiMusicRenderer';
import { PreparedStoryMediaFile, prepareStoryMediaFiles } from '../utils/mediaUploadHelper';
import { CinemaPlayerModal } from './CinemaPlayerModal';

interface BasaEstrenoViewProps {
  user: User | null;
  userProductions: CreativeProduction[];
  onSignIn: () => Promise<void>;
  onCreateProduction: (draft: CreativeProductionDraft) => Promise<void>;
  onSaveAiSong: (song: AiGeneratedSong) => Promise<void>;
  onPublishToRadio: (song: AiGeneratedSong, playImmediately?: boolean) => Promise<void>;
  onNavigateSection: (sec: NavSection) => void;
}

type FolderTab = (typeof BASA_ESTRENO_FOLDERS)[number];

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export const BasaEstrenoView: React.FC<BasaEstrenoViewProps> = ({
  user,
  userProductions,
  onSignIn,
  onCreateProduction,
  onSaveAiSong,
  onPublishToRadio,
  onNavigateSection,
}) => {
  const [projects, setProjects] = useState<BasaEstrenoProject[]>(BASA_DEFAULT_PROJECTS);
  const [activeProjectId, setActiveProjectId] = useState<string>(HISTORIA_COMPLETA_BALDERA_PROJECT.id);
  const [activeFolder, setActiveFolder] = useState<FolderTab>('03_STORYBOARD');

  // Pattern Factory Form State
  const [selectedPatternId, setSelectedPatternId] = useState<string>(BASA_ESTRENO_PATTERNS[0].id);
  const [factoryFormat, setFactoryFormat] = useState<'movie' | 'series'>('series');
  const [factoryVisualMode, setFactoryVisualMode] = useState<'cinema' | 'cartoon'>('cinema');
  const [factoryGenre, setFactoryGenre] = useState<string>(BASA_ESTRENO_PATTERNS[0].genre);
  const [factoryResolution, setFactoryResolution] = useState<string>('5120x2880');
  const [factoryLanguage, setFactoryLanguage] = useState<string>('Español dominicano');
  const [factorySceneCount, setFactorySceneCount] = useState<number>(8);
  const [factoryVisualStyle, setFactoryVisualStyle] = useState<string>(
    BASA_ESTRENO_PATTERNS[0].visualStyle
  );
  const [factorySoundtrack, setFactorySoundtrack] = useState<string>(
    BASA_ESTRENO_PATTERNS[0].soundtrackStyle
  );
  const [factoryIdea, setFactoryIdea] = useState<string>(
    'Adapta las fotos, documentos o videos cargados en una serie o película real completa estilo Disney / Columbia Pictures con personajes reales y voz natural en español.'
  );
  const [uploadedMedia, setUploadedMedia] = useState<PreparedStoryMediaFile[]>([]);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);

  // Operational States
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [isRenderingAudio, setIsRenderingAudio] = useState(false);
  const [editingSceneNum, setEditingSceneNum] = useState<number | null>(null);
  const [sceneDraft, setSceneDraft] = useState<BasaEstrenoScene | null>(null);
  const [playerProduction, setPlayerProduction] = useState<CreativeProduction | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Load any previously persisted custom BASA-Estreno projects while keeping our upgraded 3 core masters intact
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/basa-estreno/projects');
        if (!res.ok) return;
        const data = (await res.json()) as { projects?: BasaEstrenoProject[] };
        if (!active || !Array.isArray(data.projects) || data.projects.length === 0) return;
        const defaultIds = new Set(BASA_DEFAULT_PROJECTS.map((d) => d.id));
        setProjects(() => {
          const customOnes = data.projects!.filter((p) => !defaultIds.has(p.id));
          return [...BASA_DEFAULT_PROJECTS, ...customOnes];
        });
      } catch {
        // Ignore transient boot fetch
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeProject = useMemo(
    () =>
      projects.find((p) => p.id === activeProjectId) ||
      projects[0] ||
      HISTORIA_COMPLETA_BALDERA_PROJECT,
    [activeProjectId, projects]
  );

  const selectedPattern = useMemo(
    () =>
      BASA_ESTRENO_PATTERNS.find((p) => p.id === selectedPatternId) || BASA_ESTRENO_PATTERNS[0],
    [selectedPatternId]
  );

  const availablePhotoRefs = useMemo(() => {
    const base = REAL_CAST_PRESETS.map((p) => ({ label: p.name, url: p.url }));
    const uploadedImgs = uploadedMedia
      .filter((m) => m.previewUrl)
      .map((m) => ({ label: `Subida: ${m.name}`, url: m.previewUrl! }));
    return [...uploadedImgs, ...base];
  }, [uploadedMedia]);

  const handleSelectPattern = (patternId: string) => {
    setSelectedPatternId(patternId);
    const pat = BASA_ESTRENO_PATTERNS.find((p) => p.id === patternId);
    if (!pat) return;
    setFactoryFormat(pat.format);
    setFactoryVisualMode(patternId === 'patron_munequito_serie' ? 'cartoon' : 'cinema');
    setFactoryGenre(pat.genre);
    setFactoryResolution(pat.resolution);
    setFactorySceneCount(pat.defaultSceneCount);
    setFactoryVisualStyle(pat.visualStyle);
    setFactorySoundtrack(pat.soundtrackStyle);
  };

  const handleUploadMediaFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    try {
      const prepared = await prepareStoryMediaFiles(fileList);
      setUploadedMedia((prev) => [...prev, ...prepared].slice(0, 8));
      setNotice({
        type: 'ok',
        text: `${prepared.length} archivo(s) listos (fotos/PDF/video/texto) para que la IA cree personajes y escenas reales.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudieron preparar los archivos adjuntos.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const copyText = useCallback(async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {
      setNotice({ type: 'err', text: 'No se pudo copiar al portapapeles.' });
    }
  }, []);

  const syncProjectToServer = useCallback(async (proj: BasaEstrenoProject) => {
    try {
      await fetch('/api/basa-estreno/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: proj }),
      });
    } catch {
      // Non-fatal if offline
    }
  }, []);

  const handleGenerateWithPattern = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factoryIdea.trim() && uploadedMedia.length === 0) {
      setNotice({
        type: 'err',
        text: 'Escribe una historia o sube una foto, PDF, video o texto para generar la obra.',
      });
      return;
    }
    setIsGenerating(true);
    setNotice(null);
    try {
      const useMultimodal = uploadedMedia.length > 0;
      const endpoint = useMultimodal ? '/api/ai/analyze-story-media' : '/api/ai/basa-estreno';
      const payload = useMultimodal
        ? {
            idea: factoryIdea.trim(),
            format: factoryFormat,
            visualMode: factoryVisualMode,
            studioStyle:
              factoryVisualMode === 'cartoon'
                ? 'Walt Disney / Pixar Muñequito 2D'
                : 'Columbia Pictures / Netflix 5K',
            resolution: factoryResolution,
            language: factoryLanguage,
            sceneCount: factorySceneCount,
            castPresets: REAL_CAST_PRESETS,
            files: uploadedMedia.map((m) => ({
              name: m.name,
              mimeType: m.mimeType,
              dataBase64: m.dataBase64,
              textContent: m.textContent,
            })),
          }
        : {
            idea: factoryIdea.trim(),
            format: factoryFormat,
            visualMode: factoryVisualMode,
            patternId: selectedPattern.id,
            patternName: selectedPattern.name,
            genre: factoryGenre,
            resolution: factoryResolution,
            visualStyle: factoryVisualStyle,
            soundtrackStyle: factorySoundtrack,
            language: factoryLanguage,
            sceneCount: factorySceneCount,
            castPresets: REAL_CAST_PRESETS,
          };

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        project?: BasaEstrenoProject;
        error?: string;
      };
      if (!resp.ok || !data.project) {
        throw new Error(data.error || 'No se pudo generar el proyecto BASA-Estreno.');
      }

      // Attach any newly uploaded image previews directly onto generated scenes/characters if missing
      const uploadedImagePreviews = uploadedMedia.filter((m) => m.previewUrl).map((m) => m.previewUrl!);
      const enrichedScenes = (data.project.scenes || []).map((sc, idx) => ({
        ...sc,
        visualMode: sc.visualMode || factoryVisualMode,
        durationSec: sc.durationSec || 16,
        imageUrl:
          sc.imageUrl ||
          uploadedImagePreviews[idx % Math.max(1, uploadedImagePreviews.length)] ||
          REAL_CAST_PRESETS[idx % REAL_CAST_PRESETS.length].url,
      }));
      const enrichedChars = (data.project.characters || []).map((ch, idx) => ({
        ...ch,
        avatarUrl:
          ch.avatarUrl ||
          uploadedImagePreviews[idx % Math.max(1, uploadedImagePreviews.length)] ||
          REAL_CAST_PRESETS[idx % REAL_CAST_PRESETS.length].url,
      }));

      const newProj: BasaEstrenoProject = {
        ...EL_LAPIZ_DE_CAL_PROJECT,
        ...data.project,
        id: data.project.id || `basa_estreno_${Date.now()}`,
        format: factoryFormat,
        visualMode: factoryVisualMode,
        patternId: selectedPattern.id,
        characters: enrichedChars,
        scenes: enrichedScenes,
        created: new Date().toISOString(),
      };

      setProjects((prev) => [newProj, ...prev]);
      setActiveProjectId(newProj.id);
      setActiveFolder('03_STORYBOARD');
      await syncProjectToServer(newProj);

      setNotice({
        type: 'ok',
        text: `${newProj.format === 'series' ? 'Serie' : 'Película'} "${newProj.title}" generada (${
          factoryVisualMode === 'cartoon' ? 'Muñequito 2D' : 'Cine 5K'
        }) con ${newProj.scenes.length} capítulos y lista para ver y descargar.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error generando proyecto con el patrón BASA-Estreno.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCloneModelAsTemplate = () => {
    const clonedId = `basa_estreno_clon_${Date.now()}`;
    const cloned: BasaEstrenoProject = {
      ...activeProject,
      id: clonedId,
      title: `${activeProject.title} · EDICION II`,
      format: factoryFormat,
      created: new Date().toISOString(),
      scenes: activeProject.scenes.map((s) => ({ ...s })),
      characters: activeProject.characters.map((c) => ({ ...c })),
    };
    setProjects((prev) => [cloned, ...prev]);
    setActiveProjectId(clonedId);
    setActiveFolder('03_STORYBOARD');
    void syncProjectToServer(cloned);
    setNotice({
      type: 'ok',
      text: `Modelo clonado en "${cloned.title}". Ya puedes editar escenas, fotos reales o cambiar entre Cine y Muñequito.`,
    });
  };

  const handleSaveToFirestoreAndServer = async () => {
    setIsSavingCloud(true);
    setNotice(null);
    try {
      await syncProjectToServer(activeProject);
      if (!user) {
        await onSignIn();
        setIsSavingCloud(false);
        return;
      }
      const draft = convertEstrenoToProductionDraft(activeProject, activeProject.id);
      await onCreateProduction(draft);
      setNotice({
        type: 'ok',
        text: `"${activeProject.title}" guardado en tu Bóveda Cloud (Firestore) y en el servidor en vivo.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar en la nube.',
      });
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleRenderAndBroadcastSoundtrack = async () => {
    setIsRenderingAudio(true);
    setNotice(null);
    try {
      const blueprint = convertEstrenoToSongBlueprint(activeProject);
      const { blob, duration } = await renderAiSongToWav(blueprint);
      const song: AiGeneratedSong = {
        ...blueprint,
        id: `estreno-ost-${Date.now()}`,
        promptUsed: activeProject.soundtrack,
        trendTopic: `BASA-Estreno · ${activeProject.title}`,
        engineLabel: 'BASA-Estreno Orquesta WAV 44.1kHz',
        hasVocal: false,
        duration,
        fileSize: blob.size,
        coverUrl: '/src/assets/images/basa_station_cover_1795431407775.jpg',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        audioBlob: blob,
      };
      await onSaveAiSong(song);
      await onPublishToRadio(song, true);
      setNotice({
        type: 'ok',
        text: `Banda sonora oficial "${song.title}" masterizada en WAV y sonando en vivo en Radio Banda A.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo masterizar la banda sonora.',
      });
    } finally {
      setIsRenderingAudio(false);
    }
  };

  const openProjectInPlayer = (proj: BasaEstrenoProject, modeOverride?: 'cinema' | 'cartoon') => {
    const matchedCloud = userProductions.find((p) => p.id === proj.id);
    const baseProd = matchedCloud
      ? { ...matchedCloud, allowDirectDownload: true }
      : convertEstrenoToGuestPreview(proj);
    setPlayerProduction({
      ...baseProd,
      visualMode: modeOverride || proj.visualMode || baseProd.visualMode || 'cinema',
    });
  };

  const updateActiveProject = (updater: (cur: BasaEstrenoProject) => BasaEstrenoProject) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id !== activeProject.id) return p;
        const next = updater(p);
        void syncProjectToServer(next);
        return next;
      })
    );
  };

  const handleSaveSceneEdit = () => {
    if (!sceneDraft) return;
    updateActiveProject((cur) => ({
      ...cur,
      scenes: cur.scenes.map((s) => (s.number === sceneDraft.number ? sceneDraft : s)),
    }));
    setEditingSceneNum(null);
    setSceneDraft(null);
    setNotice({ type: 'ok', text: `Capítulo/Escena ${sceneDraft.number} actualizado al 100%.` });
  };

  const handleAddBlankScene = () => {
    const nextNum =
      activeProject.scenes.reduce((max, s) => Math.max(max, s.number), 0) + 1;
    const newScene: BasaEstrenoScene = {
      number: nextNum,
      title: `Capítulo ${nextNum} · Nueva Escena`,
      setting: 'Escenario principal - Atardecer',
      description: 'Continuación de la narrativa principal con personajes reales y énfasis visual 5K.',
      narrationText: 'La historia avanza mostrando que la constancia y la unión familiar abren cada puerta.',
      emotion: 'Esperanza y avance',
      camera: 'Tracking shot 5K, medium close-up',
      lighting: 'Golden hour cinematic',
      sound: 'Cuerdas y piano ascendente',
      durationLabel: `${String(nextNum * 3).padStart(2, '0')}:00`,
      durationSec: 16,
      imageUrl: REAL_CAST_PRESETS[nextNum % REAL_CAST_PRESETS.length].url,
      visualMode: activeProject.visualMode || 'cinema',
      accentColor: '#F59E0B',
    };
    updateActiveProject((cur) => ({
      ...cur,
      scenes: [...cur.scenes, newScene],
    }));
    setEditingSceneNum(nextNum);
    setSceneDraft(newScene);
  };

  const handleDeleteScene = (num: number) => {
    if (activeProject.scenes.length <= 1) {
      setNotice({ type: 'err', text: 'El proyecto debe conservar al menos un capítulo/escena.' });
      return;
    }
    updateActiveProject((cur) => ({
      ...cur,
      scenes: cur.scenes
        .filter((s) => s.number !== num)
        .map((s, idx) => ({ ...s, number: idx + 1 })),
    }));
    setEditingSceneNum(null);
    setSceneDraft(null);
  };

  const totalRealSeconds = useMemo(
    () =>
      3.2 +
      2.6 +
      activeProject.scenes.reduce((sum, sc) => sum + (Number(sc.durationSec) || 15), 0),
    [activeProject.scenes]
  );

  const safeSlug = activeProject.title.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase() || 'proyecto';

  return (
    <div className="space-y-6 pb-8">
      {/* Top Studio Header */}
      <div className="bg-[#131722] border border-white/10 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-400 mb-1.5">
              <Clapperboard className="w-3.5 h-3.5" />
              <span>BASA-Estreno 5K · Cine Real, Serie Familiar y Muñequito Guía 2D</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Tu Historia Real Completa · Cine, Series y Muñequitos 5K
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              Incluye tu historia completa de <strong>Los Baldera &amp; El Lápiz de Cal</strong> con tus{' '}
              <strong>9 fotos reales</strong> integradas, voz natural capítulo por capítulo, modo{' '}
              <strong>Muñequito 2D de guía</strong> y descarga directa de video WebM, audio WAV y guion.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Calidad</p>
              <p className="text-base font-bold font-mono tabular-nums text-amber-400">
                5K HD
              </p>
            </div>
            <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Duración</p>
              <p className="text-base font-bold font-mono tabular-nums text-white">
                {Math.floor(totalRealSeconds / 60)}m {Math.round(totalRealSeconds % 60)}s
              </p>
            </div>
            <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Capítulos</p>
              <p className="text-base font-bold font-mono tabular-nums text-emerald-400">
                {activeProject.scenes.length}
              </p>
            </div>
          </div>
        </div>

        {/* Active Project Selector Bar */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {projects.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => setActiveProjectId(proj.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  proj.id === activeProject.id
                    ? 'bg-rose-600 text-white'
                    : 'bg-[#0B0E14] text-slate-300 hover:bg-white/5 border border-white/10'
                }`}
              >
                {proj.visualMode === 'cartoon' ? (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                ) : proj.format === 'series' ? (
                  <Tv className="w-3.5 h-3.5" />
                ) : (
                  <Film className="w-3.5 h-3.5" />
                )}
                <span className="truncate max-w-[230px]">{proj.title}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigateSection('cinema-vault')}
            className="text-xs text-cyan-300 hover:text-cyan-200 px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 cursor-pointer"
          >
            Ver Bóveda Cine & Series 5K →
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {notice && (
        <div
          className={`rounded-xl px-4 py-3 border flex items-start gap-3 text-sm ${
            notice.type === 'ok'
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT: Active Movie Hero, Real Cast Photos & Folder Workbench (7 cols) */}
        <div className="xl:col-span-7 space-y-6">
          <div className="bg-[#131722] border border-white/10 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase text-rose-400">
                  <span>
                    {activeProject.visualMode === 'cartoon'
                      ? 'MUÑEQUITO ANIMADO 2D · GUÍA'
                      : activeProject.format === 'series'
                      ? 'SERIE REAL 5K'
                      : 'PELÍCULA MODELO 5K'}
                  </span>
                  <span>·</span>
                  <span>{activeProject.scenes.length} Capítulos</span>
                  <span>·</span>
                  <span>{activeProject.language}</span>
                </div>
                <h2 className="text-2xl font-bold text-white mt-1">{activeProject.title}</h2>
                <p className="text-xs text-amber-300 mt-0.5">{activeProject.genre}</p>
              </div>

              <button
                type="button"
                onClick={handleCloneModelAsTemplate}
                className="px-3 py-1.5 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/15 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>Clonar como Base Editable</span>
              </button>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">{activeProject.logline}</p>
            <p className="text-xs text-slate-400 leading-relaxed bg-[#0B0E14] border border-white/10 rounded-lg p-3.5 whitespace-pre-line">
              {activeProject.synopsis}
            </p>

            {/* Real Cast Photos Strip */}
            <div className="bg-[#0B0E14] border border-white/10 rounded-lg p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  <span>Personajes y Fotos Reales Integradas ({activeProject.characters.length})</span>
                </span>
                <span className="text-[11px] text-emerald-400">Listos en Video 5K y Muñequito</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {activeProject.characters.map((ch, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 bg-[#131722] border border-white/8 rounded-lg p-2"
                  >
                    {ch.avatarUrl ? (
                      <img
                        src={ch.avatarUrl}
                        alt={ch.name}
                        className="w-10 h-10 rounded-full object-cover border border-amber-400/50 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-rose-600/30 border border-rose-500/40 flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {ch.name[0] || 'P'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{ch.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{ch.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Primary Production Action Buttons */}
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => openProjectInPlayer(activeProject, 'cinema')}
                className="px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Ver Historia Completa &amp; Descargar</span>
              </button>

              <button
                type="button"
                onClick={() => openProjectInPlayer(activeProject, 'cartoon')}
                className="px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Tv className="w-4 h-4" />
                <span>Modo Muñequito 2D (Guía)</span>
              </button>

              <button
                type="button"
                onClick={() => openProjectInPlayer(SERIE_MUNEQUITO_GUIA_PROJECT, 'cartoon')}
                className="px-3.5 py-2.5 rounded-lg bg-[#0B0E14] hover:bg-white/10 border border-white/15 text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Abrir Plantilla Muñequito</span>
              </button>

              <button
                type="button"
                onClick={handleSaveToFirestoreAndServer}
                disabled={isSavingCloud}
                className="px-3.5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {isSavingCloud ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Cloud className="w-4 h-4" />
                )}
                <span>{user ? 'Guardar Online' : 'Conectar y Guardar'}</span>
              </button>

              <button
                type="button"
                onClick={handleRenderAndBroadcastSoundtrack}
                disabled={isRenderingAudio}
                className="px-3.5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                {isRenderingAudio ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Radio className="w-4 h-4" />
                )}
                <span>Emitir Tema en Radio</span>
              </button>
            </div>
          </div>

          {/* Interactive BASA-Estreno Folder Architecture (01_GUION .. 06_EXPORT) */}
          <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-amber-400" />
                <span>Capítulos, Fotos y Guion ({activeProject.title})</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                Estructura BASA-Estreno
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {BASA_ESTRENO_FOLDERS.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setActiveFolder(folder)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                    activeFolder === folder
                      ? 'bg-amber-600 text-white font-semibold'
                      : 'bg-[#0B0E14] text-slate-300 hover:bg-white/5 border border-white/10'
                  }`}
                >
                  {folder}
                </button>
              ))}
            </div>

            {/* 01_GUION */}
            {activeFolder === '01_GUION' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-mono text-slate-300">01_GUION / estructura_guion.txt</p>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${safeSlug}_estructura_guion.txt`,
                        buildScreenplayOutlineText(activeProject)
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/15 text-xs text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                    <span>Descargar Guion (.txt)</span>
                  </button>
                </div>
                <pre className="bg-[#0B0E14] border border-white/10 rounded-lg p-4 text-xs text-slate-200 whitespace-pre-wrap max-h-[420px] overflow-y-auto font-mono">
                  {buildScreenplayOutlineText(activeProject)}
                </pre>
              </div>
            )}

            {/* 02_PROMPTS */}
            {activeFolder === '02_PROMPTS' && (
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {activeProject.scenes.map((scene) => {
                  const promptStr = buildCinematicPrompt(activeProject, scene);
                  const copyKey = `prompt-${activeProject.id}-${scene.number}`;
                  const filename = `ESCENA_${scene.number}_${scene.title.replace(/\s+/g, '_')}.txt`;
                  return (
                    <div
                      key={scene.number}
                      className="bg-[#0B0E14] border border-white/10 rounded-lg p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-mono font-semibold text-amber-400">{filename}</p>
                          <p className="text-[11px] text-slate-400">
                            {scene.setting} · Emoción: {scene.emotion}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copyText(copyKey, promptStr)}
                            className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === copyKey ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Copiar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadTextFile(filename, promptStr)}
                            className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-xs text-amber-300 flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>.TXT</span>
                          </button>
                        </div>
                      </div>
                      <pre className="text-[11px] text-slate-300 whitespace-pre-wrap font-mono leading-relaxed">
                        {promptStr}
                      </pre>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 03_STORYBOARD (Editable Scenes with Real Photos & Narration) */}
            {activeFolder === '03_STORYBOARD' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-300">
                    Asigna fotos reales, texto de locución y modo (Cine / Muñequito) por capítulo.
                  </p>
                  <button
                    type="button"
                    onClick={handleAddBlankScene}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Capítulo</span>
                  </button>
                </div>

                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                  {activeProject.scenes.map((scene) => {
                    const isEditing = editingSceneNum === scene.number && sceneDraft;
                    return (
                      <div
                        key={scene.number}
                        className="bg-[#0B0E14] border border-white/10 rounded-lg p-4 space-y-3"
                      >
                        {isEditing ? (
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                value={sceneDraft.title}
                                onChange={(e) =>
                                  setSceneDraft({ ...sceneDraft, title: e.target.value })
                                }
                                placeholder="Título de escena"
                                className="px-3 py-1.5 rounded bg-[#131722] border border-white/15 text-xs text-white"
                              />
                              <input
                                type="text"
                                value={sceneDraft.setting}
                                onChange={(e) =>
                                  setSceneDraft({ ...sceneDraft, setting: e.target.value })
                                }
                                placeholder="Escenario / Momento"
                                className="px-3 py-1.5 rounded bg-[#131722] border border-white/15 text-xs text-white"
                              />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select
                                value={sceneDraft.imageUrl || ''}
                                onChange={(e) =>
                                  setSceneDraft({ ...sceneDraft, imageUrl: e.target.value })
                                }
                                className="px-2.5 py-1.5 rounded bg-[#131722] border border-white/15 text-xs text-white"
                              >
                                <option value="">Sin foto (Fondo Studio IA)</option>
                                {availablePhotoRefs.map((ref, rIdx) => (
                                  <option key={rIdx} value={ref.url}>
                                    Foto: {ref.label}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={sceneDraft.visualMode || 'cinema'}
                                onChange={(e) =>
                                  setSceneDraft({
                                    ...sceneDraft,
                                    visualMode: e.target.value as 'cinema' | 'cartoon',
                                  })
                                }
                                className="px-2.5 py-1.5 rounded bg-[#131722] border border-white/15 text-xs text-white"
                              >
                                <option value="cinema">Cine Realista 5K</option>
                                <option value="cartoon">Muñequito 2D</option>
                              </select>
                              <input
                                type="number"
                                min={8}
                                max={45}
                                value={sceneDraft.durationSec || 16}
                                onChange={(e) =>
                                  setSceneDraft({
                                    ...sceneDraft,
                                    durationSec: Number(e.target.value) || 16,
                                  })
                                }
                                placeholder="Segundos"
                                className="px-2.5 py-1.5 rounded bg-[#131722] border border-white/15 text-xs text-white font-mono"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={sceneDraft.description}
                              onChange={(e) =>
                                setSceneDraft({ ...sceneDraft, description: e.target.value })
                              }
                              placeholder="Descripción visual..."
                              className="w-full px-3 py-1.5 rounded bg-[#131722] border border-white/15 text-xs text-white"
                            />
                            <textarea
                              rows={2}
                              value={sceneDraft.narrationText || ''}
                              onChange={(e) =>
                                setSceneDraft({ ...sceneDraft, narrationText: e.target.value })
                              }
                              placeholder="Texto de voz en off (narrador natural)..."
                              className="w-full px-3 py-1.5 rounded bg-[#131722] border border-white/15 text-xs text-amber-200"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSceneNum(null);
                                  setSceneDraft(null);
                                }}
                                className="px-3 py-1.5 rounded bg-white/5 text-xs text-slate-300 cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveSceneEdit}
                                className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium flex items-center gap-1 cursor-pointer"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Guardar Cambios</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            {scene.imageUrl && (
                              <img
                                src={scene.imageUrl}
                                alt={scene.title}
                                className="w-20 h-14 rounded-md object-cover border border-white/15 shrink-0 mt-0.5"
                              />
                            )}
                            <div className="space-y-1 flex-1 min-w-0">
                              <p className="text-sm font-semibold text-white">
                                {scene.number}. {scene.title}{' '}
                                <span className="text-xs font-mono text-emerald-400">
                                  ({scene.durationSec || 16}s)
                                </span>
                              </p>
                              <p className="text-xs text-amber-300">
                                {scene.setting} · {scene.emotion}
                              </p>
                              <p className="text-xs text-slate-300">{scene.description}</p>
                              {scene.narrationText && (
                                <p className="text-[11px] text-cyan-200 italic">
                                  Voz: &ldquo;{scene.narrationText}&rdquo;
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSceneNum(scene.number);
                                  setSceneDraft({ ...scene });
                                }}
                                className="p-1.5 rounded bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer"
                                aria-label="Editar escena"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteScene(scene.number)}
                                className="p-1.5 rounded bg-white/5 hover:bg-rose-950 text-rose-400 cursor-pointer"
                                aria-label="Eliminar escena"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 04_AUDIO */}
            {activeFolder === '04_AUDIO' && (
              <div className="space-y-3 bg-[#0B0E14] border border-white/10 rounded-lg p-4">
                <p className="text-xs font-mono text-rose-400">04_AUDIO / soundtrack_prompt.txt</p>
                <p className="text-sm text-slate-200">{activeProject.soundtrack}</p>
                <pre className="text-xs text-slate-300 bg-[#131722] border border-white/10 rounded p-3 whitespace-pre-wrap font-sans">
                  {activeProject.lyrics}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(`${safeSlug}_soundtrack_prompt.txt`, activeProject.soundtrack)
                    }
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                    <span>Descargar soundtrack_prompt.txt</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRenderAndBroadcastSoundtrack}
                    disabled={isRenderingAudio}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs text-white font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>Masterizar WAV & Emitir en Radio</span>
                  </button>
                </div>
              </div>
            )}

            {/* 05_VIDEO */}
            {activeFolder === '05_VIDEO' && (
              <div className="space-y-3 bg-[#0B0E14] border border-white/10 rounded-lg p-4">
                <p className="text-xs font-mono text-indigo-400">
                  05_VIDEO / Pipeline Maestro de Video ({activeProject.resolution})
                </p>
                <p className="text-xs text-slate-300">
                  Abre el reproductor maestro 5K para generar la narración natural capítulo por capítulo,
                  alternar entre Cine Realista y Muñequito 2D y descargar la película completa en WebM.
                </p>
                <button
                  type="button"
                  onClick={() => openProjectInPlayer(activeProject)}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Abrir Estudio de Video 5K y Exportar Completa</span>
                </button>
              </div>
            )}

            {/* 06_EXPORT */}
            {activeFolder === '06_EXPORT' && (
              <div className="space-y-3 bg-[#0B0E14] border border-white/10 rounded-lg p-4">
                <p className="text-xs font-mono text-emerald-400">
                  06_EXPORT / Paquete Completo Listo para Producción
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${safeSlug}_project.json`,
                        JSON.stringify(activeProject, null, 2),
                        'application/json;charset=utf-8'
                      )
                    }
                    className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Descargar project.json</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `basa_estreno_${safeSlug}.py`,
                        buildPythonEstrenoScript(activeProject),
                        'text/x-python;charset=utf-8'
                      )
                    }
                    className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Code2 className="w-4 h-4" />
                    <span>Descargar Generador Python (.py)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Multimodal Upload & Pattern Factory (5 cols) */}
        <div className="xl:col-span-5">
          <form
            onSubmit={handleGenerateWithPattern}
            className="bg-[#131722] border border-white/10 rounded-xl p-5 sm:p-6 space-y-4 sticky top-4"
          >
            <div className="flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-amber-400" />
              <div>
                <h2 className="text-base font-bold text-white">
                  Creador Multimodal IA · Fotos, Video, PDF y Patrón
                </h2>
                <p className="text-xs text-slate-400">
                  Sube fotos de personas reales, videos, PDFs o texto y crea películas, series o muñequitos 5K.
                </p>
              </div>
            </div>

            {/* Multimodal Drop / Upload Box */}
            <div className="rounded-xl border border-dashed border-amber-500/40 bg-[#0B0E14] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-slate-300">
                  <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Cargar Fotos, Video, PDF o Guion</span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    La IA analiza cada rostro/documento y lo integra a los capítulos.
                  </p>
                </div>
                <input
                  ref={mediaInputRef}
                  type="file"
                  multiple
                  accept="image/*,application/pdf,video/*,.txt,.md"
                  onChange={handleUploadMediaFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => mediaInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir Archivos</span>
                </button>
              </div>

              {uploadedMedia.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {uploadedMedia.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-1.5 bg-[#131722] border border-white/10 rounded-md px-2 py-1 text-[11px] text-slate-200"
                    >
                      {m.previewUrl && (
                        <img
                          src={m.previewUrl}
                          alt={m.name}
                          className="w-5 h-5 rounded object-cover"
                        />
                      )}
                      <span className="truncate max-w-[130px]">{m.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setUploadedMedia((prev) => prev.filter((item) => item.id !== m.id))
                        }
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        aria-label="Quitar archivo"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Patrón Estructural BASA-Estreno
              </label>
              <select
                value={selectedPatternId}
                onChange={(e) => handleSelectPattern(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                {BASA_ESTRENO_PATTERNS.map((pat) => (
                  <option key={pat.id} value={pat.id}>
                    {pat.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 mt-1">{selectedPattern.description}</p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Formato</label>
                <select
                  value={factoryFormat}
                  onChange={(e) => setFactoryFormat(e.target.value as 'movie' | 'series')}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white"
                >
                  <option value="series">Serie Capítulos</option>
                  <option value="movie">Película Full</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Estilo Visual</label>
                <select
                  value={factoryVisualMode}
                  onChange={(e) => setFactoryVisualMode(e.target.value as 'cinema' | 'cartoon')}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white"
                >
                  <option value="cinema">Cine Real 5K</option>
                  <option value="cartoon">Muñequito 2D</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Capítulos</label>
                <input
                  type="number"
                  min={4}
                  max={12}
                  value={factorySceneCount}
                  onChange={(e) => setFactorySceneCount(Number(e.target.value) || 6)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Resolución</label>
                <select
                  value={factoryResolution}
                  onChange={(e) => setFactoryResolution(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white font-mono"
                >
                  <option value="5120x2880">5K · 5120x2880 (16:9)</option>
                  <option value="3840x2160">4K · 3840x2160 (16:9)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Idioma</label>
                <input
                  type="text"
                  value={factoryLanguage}
                  onChange={(e) => setFactoryLanguage(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Describe tu Historia, Escena o Qué Deben Hacer los Personajes
              </label>
              <textarea
                rows={4}
                value={factoryIdea}
                onChange={(e) => setFactoryIdea(e.target.value)}
                placeholder="Describe tu historia, canción, o cómo integrar las fotos/PDFs..."
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <button
              type="submit"
              disabled={isGenerating}
              className="w-full py-3 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {isGenerating
                  ? 'Analizando Material y Produciendo...'
                  : uploadedMedia.length > 0
                  ? `Analizar ${uploadedMedia.length} Archivo(s) y Crear Obra 5K`
                  : 'Generar Nueva Obra con Patrón BASA-Estreno'}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Built-in 5K Cinema & 2D Cartoon Player Modal */}
      {playerProduction && (
        <CinemaPlayerModal
          production={playerProduction}
          isOwner={true}
          onOpenContract={() => {
            setPlayerProduction(null);
            onNavigateSection('cinema-vault');
          }}
          onOpenPayment={() => {
            setPlayerProduction(null);
            onNavigateSection('cinema-vault');
          }}
          onClose={() => setPlayerProduction(null)}
        />
      )}
    </div>
  );
};
