import React, { useState } from 'react';
import {
  X,
  Save,
  Plus,
  Trash2,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Play,
  Loader2,
  CheckCircle2,
  Users,
  Clapperboard,
  Sliders,
  ImagePlus,
} from 'lucide-react';
import {
  CreativeProduction,
  DrumStyle,
  ProductionCharacter,
  ProductionScene,
} from '../types/radio';
import { REAL_CAST_PRESETS } from '../utils/basaEstrenoPattern';
import { ProductionUpdateFields } from '../utils/firestoreProductions';
import { prepareStoryMediaFiles } from '../utils/mediaUploadHelper';

interface ProductionFullEditorProps {
  production: CreativeProduction;
  isOwner: boolean;
  isGuestPreview?: boolean;
  onSave: (production: CreativeProduction, updates: ProductionUpdateFields) => Promise<void>;
  onDelete?: (productionId: string) => Promise<void>;
  onOpenPlayer?: (updatedPreview: CreativeProduction) => void;
  onClose: () => void;
}

type EditorSection = 'scenes' | 'story' | 'cast';

const ACCENT_PALETTE = ['#F59E0B', '#E11D48', '#3B82F6', '#10B981', '#6366F1', '#EC4899'];

export const ProductionFullEditor: React.FC<ProductionFullEditorProps> = ({
  production,
  isOwner,
  isGuestPreview = false,
  onSave,
  onDelete,
  onOpenPlayer,
  onClose,
}) => {
  const [section, setSection] = useState<EditorSection>('scenes');

  const [title, setTitle] = useState(production.title);
  const [genre, setGenre] = useState(production.genre);
  const [rating, setRating] = useState(production.rating || 'ATP');
  const [logline, setLogline] = useState(production.logline);
  const [synopsis, setSynopsis] = useState(production.synopsis);
  const [lyrics, setLyrics] = useState(production.lyrics || '');
  const [soundtrackPrompt, setSoundtrackPrompt] = useState(production.soundtrackPrompt || '');
  const [studioStyle, setStudioStyle] = useState(production.studioStyle);
  const [targetPlatform, setTargetPlatform] = useState(production.targetPlatform);
  const [resolution, setResolution] = useState<CreativeProduction['resolution']>(
    production.resolution
  );
  const [bpm, setBpm] = useState<number>(production.bpm || 96);
  const [drumStyle, setDrumStyle] = useState<DrumStyle>(production.drumStyle || 'pop');
  const [visualMode, setVisualMode] = useState<'cinema' | 'cartoon'>(
    production.visualMode || 'cinema'
  );

  const [characters, setCharacters] = useState<ProductionCharacter[]>(
    Array.isArray(production.characters) ? production.characters.map((c) => ({ ...c })) : []
  );
  const [scenes, setScenes] = useState<ProductionScene[]>(
    Array.isArray(production.scenes)
      ? production.scenes.map((sc, i) => ({ ...sc, index: i + 1 }))
      : []
  );

  const [newScenePrompt, setNewScenePrompt] = useState('');
  const [enhancePromptMap, setEnhancePromptMap] = useState<Record<number, string>>({});
  const [busySceneIdx, setBusySceneIdx] = useState<number | 'append' | null>(null);
  const [aiSceneError, setAiSceneError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const buildUpdatePayload = (): ProductionUpdateFields => ({
    title: title.trim() || production.title,
    genre: genre.trim() || production.genre,
    rating: rating.trim() || 'ATP',
    logline: logline.trim() || production.logline,
    synopsis: synopsis.trim() || production.synopsis,
    lyrics,
    soundtrackPrompt,
    studioStyle: studioStyle.trim() || production.studioStyle,
    targetPlatform: targetPlatform.trim() || production.targetPlatform,
    resolution,
    bpm: Math.max(60, Math.min(200, Math.round(bpm || 96))),
    drumStyle,
    characters,
    scenes: scenes.map((sc, idx) => ({
      ...sc,
      index: idx + 1,
      visualMode: sc.visualMode || visualMode,
    })),
  });

  const buildLivePreviewProduction = (): CreativeProduction => ({
    ...production,
    ...buildUpdatePayload(),
    visualMode,
    updatedAtMs: Date.now(),
  });

  const handleSave = async (closeAfter: boolean) => {
    setSaving(true);
    setSaveNotice(null);
    setAiSceneError(null);
    try {
      await onSave(production, buildUpdatePayload());
      setSaveNotice(
        isGuestPreview
          ? 'Cambios aplicados en vista previa. Inicia sesión para guardar permanente en Firestore.'
          : 'Guardado online en Firestore. Puedes seguir editando o proyectar en 5K.'
      );
      if (closeAfter) {
        onClose();
      }
    } catch (err) {
      setAiSceneError(err instanceof Error ? err.message : 'No se pudieron guardar los cambios.');
    } finally {
      setSaving(false);
    }
  };

  const handleSceneChange = (
    idx: number,
    patch: Partial<Omit<ProductionScene, 'index'>>
  ) => {
    setScenes((prev) =>
      prev.map((sc, i) => (i === idx ? { ...sc, ...patch, index: i + 1 } : sc))
    );
    setSaveNotice(null);
  };

  const handleMoveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    setScenes((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy.map((sc, i) => ({ ...sc, index: i + 1 }));
    });
    setSaveNotice(null);
  };

  const handleDeleteScene = (idx: number) => {
    setScenes((prev) =>
      prev.filter((_, i) => i !== idx).map((sc, i) => ({ ...sc, index: i + 1 }))
    );
    setSaveNotice(null);
  };

  const handleAddBlankScene = () => {
    const nextNum = scenes.length + 1;
    const color = ACCENT_PALETTE[(nextNum - 1) % ACCENT_PALETTE.length];
    setScenes((prev) => [
      ...prev,
      {
        index: nextNum,
        title: `Nueva Escena ${nextNum}`,
        durationLabel: '04:00',
        visualDescription:
          'Describe aquí el plano cinematográfico, ambiente, personajes en cuadro y acción principal.',
        cameraAndLighting: '5K Anamórfico · Iluminación dramática natural',
        dialogue: 'Línea clave de diálogo o narración en voz en off.',
        accentColor: color,
      },
    ]);
    setSaveNotice(null);
  };

  const handleAiAppendScene = async () => {
    setBusySceneIdx('append');
    setAiSceneError(null);
    try {
      const existingSummary = scenes
        .map((sc) => `${sc.index}. ${sc.title}: ${sc.visualDescription}`)
        .join('\n');
      const resp = await fetch('/api/ai/expand-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'append',
          productionTitle: title,
          genre,
          studioStyle,
          synopsis,
          existingScenesSummary: existingSummary,
          instruction: newScenePrompt.trim(),
          nextIndex: scenes.length + 1,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo ampliar la historia con IA.');
      }
      setScenes((prev) => [
        ...prev,
        {
          index: prev.length + 1,
          title: String(data.title || `Escena ${prev.length + 1}`),
          durationLabel: String(data.durationLabel || '04:30'),
          visualDescription: String(data.visualDescription || ''),
          cameraAndLighting: String(data.cameraAndLighting || '5K IMAX Anamórfico'),
          dialogue: String(data.dialogue || ''),
          accentColor: /^#[0-9a-fA-F]{6}$/.test(String(data.accentColor || ''))
            ? String(data.accentColor)
            : '#F59E0B',
        },
      ]);
      setNewScenePrompt('');
      setSaveNotice(null);
    } catch (err) {
      setAiSceneError(err instanceof Error ? err.message : 'Error generando nueva escena con IA.');
    } finally {
      setBusySceneIdx(null);
    }
  };

  const handleAiEnhanceScene = async (idx: number) => {
    const targetScene = scenes[idx];
    if (!targetScene) return;
    setBusySceneIdx(idx);
    setAiSceneError(null);
    try {
      const resp = await fetch('/api/ai/expand-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'enhance',
          productionTitle: title,
          genre,
          studioStyle,
          synopsis,
          scene: targetScene,
          instruction: enhancePromptMap[idx] || '',
          nextIndex: idx + 1,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo ampliar la escena con IA.');
      }
      handleSceneChange(idx, {
        title: String(data.title || targetScene.title),
        durationLabel: String(data.durationLabel || targetScene.durationLabel),
        visualDescription: String(data.visualDescription || targetScene.visualDescription),
        cameraAndLighting: String(data.cameraAndLighting || targetScene.cameraAndLighting),
        dialogue: String(data.dialogue || targetScene.dialogue),
        accentColor: /^#[0-9a-fA-F]{6}$/.test(String(data.accentColor || ''))
          ? String(data.accentColor)
          : targetScene.accentColor,
      });
      setEnhancePromptMap((prev) => ({ ...prev, [idx]: '' }));
    } catch (err) {
      setAiSceneError(err instanceof Error ? err.message : 'Error ampliando escena con IA.');
    } finally {
      setBusySceneIdx(null);
    }
  };

  const handleDeleteMovie = async () => {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete(production.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl border border-white/15 bg-[#121722] flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="px-5 py-4 border-b border-white/10 bg-[#0F131C] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
              <Clapperboard className="w-4 h-4 shrink-0" />
              <span>Editor Completo de Película &amp; Escenas 5K</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400 font-mono">{scenes.length} escenas</span>
            </div>
            <h2 className="font-display text-lg font-bold text-white truncate mt-0.5">
              {title || production.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenPlayer && (
              <button
                type="button"
                onClick={() => onOpenPlayer(buildLivePreviewProduction())}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current text-rose-400" />
                <span>Proyectar 5K</span>
              </button>
            )}

            {(isOwner || isGuestPreview) && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Guardar y Seguir Editando</span>
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Guardar y Cerrar</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar editor"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Sub-Nav Tabs & Status */}
        <div className="px-5 py-3 border-b border-white/8 bg-[#0B0E14] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#121722] border border-white/10">
            <button
              type="button"
              onClick={() => setSection('scenes')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                section === 'scenes' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Clapperboard className="w-3.5 h-3.5" />
              <span>Escenas ({scenes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('story')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                section === 'story' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Historia, Música y 5K</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('cast')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                section === 'cast' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Reparto ({characters.length})</span>
            </button>
          </div>

          {onDelete && isOwner && (
            <div className="flex items-center gap-2">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 text-xs text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Borrar Película</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-rose-300">¿Confirmar eliminación?</span>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDeleteMovie}
                    className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    {deleting ? 'Borrando...' : 'Sí, Borrar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-md bg-white/10 text-xs text-slate-200 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {(saveNotice || aiSceneError) && (
          <div className="px-5 pt-3 shrink-0 space-y-2">
            {saveNotice && (
              <div className="flex items-center gap-2 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3.5 py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            )}
            {aiSceneError && (
              <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2">
                {aiSceneError}
              </div>
            )}
          </div>
        )}

        {/* Scrollable Editor Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {section === 'scenes' && (
            <div className="space-y-4">
              {/* Top Add / AI Expand Bar */}
              <div className="rounded-xl border border-amber-500/25 bg-[#0B0E14] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-amber-300">
                      Ampliar Película o Agregar Nueva Escena
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Añade una escena manualmente o escribe una idea para que la IA amplíe la historia automáticamente.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBlankScene}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar Escena Manual</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newScenePrompt}
                    onChange={(e) => setNewScenePrompt(e.target.value)}
                    placeholder="Ej. Escena extra mostrando la graduación en vivo con Speakers 2020 y testimonios reales..."
                    className="flex-1 px-3.5 py-2 rounded-lg bg-[#121722] border border-white/10 text-xs text-white placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    disabled={busySceneIdx !== null}
                    onClick={handleAiAppendScene}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {busySceneIdx === 'append' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {busySceneIdx === 'append' ? 'Generando Escena...' : 'Ampliar con Nueva Escena IA'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Scenes List */}
              {scenes.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#0B0E14] p-8 text-center text-xs text-slate-400">
                  No hay escenas aún. Usa &ldquo;Agregar Escena Manual&rdquo; o &ldquo;Ampliar con Nueva Escena IA&rdquo;.
                </div>
              ) : (
                <div className="space-y-4">
                  {scenes.map((sc, idx) => (
                    <div
                      key={`${idx}-${sc.index}`}
                      className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/8">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-3 h-3 rounded-sm shrink-0"
                            style={{ backgroundColor: sc.accentColor || '#F59E0B' }}
                          />
                          <span className="text-xs font-mono font-bold text-amber-300">
                            ESCENA {idx + 1}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveScene(idx, -1)}
                            title="Subir escena"
                            className="p-1.5 rounded-md bg-white/6 hover:bg-white/12 disabled:opacity-30 text-slate-200 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === scenes.length - 1}
                            onClick={() => handleMoveScene(idx, 1)}
                            title="Bajar escena"
                            className="p-1.5 rounded-md bg-white/6 hover:bg-white/12 disabled:opacity-30 text-slate-200 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteScene(idx)}
                            title="Borrar esta escena"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-500/10 hover:bg-rose-500/20 text-xs text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Borrar Escena</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                        <div className="md:col-span-6 space-y-1">
                          <label className="text-slate-400">Título de Escena</label>
                          <input
                            type="text"
                            value={sc.title}
                            onChange={(e) => handleSceneChange(idx, { title: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                          />
                        </div>
                        <div className="md:col-span-3 space-y-1">
                          <label className="text-slate-400">Tiempo / Duración</label>
                          <input
                            type="text"
                            value={sc.durationLabel}
                            onChange={(e) => handleSceneChange(idx, { durationLabel: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white font-mono"
                          />
                        </div>
                        <div className="md:col-span-3 space-y-1">
                          <label className="text-slate-400">Color de Acento</label>
                          <div className="flex items-center gap-1.5 pt-1">
                            {ACCENT_PALETTE.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => handleSceneChange(idx, { accentColor: hex })}
                                className={`w-6 h-6 rounded-md border cursor-pointer ${
                                  sc.accentColor === hex ? 'border-white scale-110' : 'border-white/20'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="md:col-span-12 space-y-1">
                          <label className="text-slate-400">Cámara, Lente e Iluminación 5K</label>
                          <input
                            type="text"
                            value={sc.cameraAndLighting}
                            onChange={(e) =>
                              handleSceneChange(idx, { cameraAndLighting: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                          />
                        </div>

                        <div className="md:col-span-6 space-y-1">
                          <label className="text-slate-400">Descripción Visual Cinematográfica</label>
                          <textarea
                            rows={3}
                            value={sc.visualDescription}
                            onChange={(e) =>
                              handleSceneChange(idx, { visualDescription: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                          />
                        </div>

                        <div className="md:col-span-6 space-y-1">
                          <label className="text-slate-400">Diálogo / Narración Natural en Voz en Off</label>
                          <textarea
                            rows={3}
                            value={sc.narrationText ?? sc.dialogue}
                            onChange={(e) =>
                              handleSceneChange(idx, {
                                narrationText: e.target.value,
                                dialogue: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                          />
                        </div>

                        <div className="md:col-span-5 space-y-1">
                          <label className="text-slate-400">Foto Real / Escenario de Escena</label>
                          <div className="flex items-center gap-2">
                            {sc.imageUrl && (
                              <img
                                src={sc.imageUrl}
                                alt={sc.title}
                                className="w-10 h-10 rounded-md object-cover border border-white/15 shrink-0"
                              />
                            )}
                            <select
                              value={
                                REAL_CAST_PRESETS.some((p) => p.url === sc.imageUrl)
                                  ? sc.imageUrl
                                  : sc.imageUrl
                                  ? '__custom__'
                                  : ''
                              }
                              onChange={(e) => {
                                if (e.target.value !== '__custom__') {
                                  handleSceneChange(idx, { imageUrl: e.target.value || undefined });
                                }
                              }}
                              className="flex-1 px-2.5 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                            >
                              <option value="">Arte Generado IA 5K / Automático</option>
                              {sc.imageUrl &&
                                !REAL_CAST_PRESETS.some((p) => p.url === sc.imageUrl) && (
                                  <option value="__custom__">Foto Subida Personalizada</option>
                                )}
                              {REAL_CAST_PRESETS.map((preset) => (
                                <option key={preset.id} value={preset.url}>
                                  {preset.name}
                                </option>
                              ))}
                            </select>
                            <label
                              title="Subir foto propia para esta escena"
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 cursor-pointer shrink-0"
                            >
                              <ImagePlus className="w-3.5 h-3.5" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  if (!e.target.files?.length) return;
                                  const res = await prepareStoryMediaFiles(e.target.files);
                                  if (res[0]?.previewUrl) {
                                    handleSceneChange(idx, { imageUrl: res[0].previewUrl });
                                  }
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        </div>

                        <div className="md:col-span-4 space-y-1">
                          <label className="text-slate-400">Estilo Visual de Escena</label>
                          <select
                            value={sc.visualMode || visualMode}
                            onChange={(e) =>
                              handleSceneChange(idx, {
                                visualMode: e.target.value as 'cinema' | 'cartoon',
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                          >
                            <option value="cinema">Cine Realista 5K</option>
                            <option value="cartoon">Muñequito Animado 2D</option>
                          </select>
                        </div>

                        <div className="md:col-span-3 space-y-1">
                          <label className="text-slate-400">Segundos en Pantalla</label>
                          <input
                            type="number"
                            min={6}
                            max={60}
                            value={sc.durationSec || 14}
                            onChange={(e) =>
                              handleSceneChange(idx, {
                                durationSec: Math.max(6, Math.min(60, Number(e.target.value) || 14)),
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white font-mono"
                          />
                        </div>
                      </div>

                      {/* AI Enhance This Scene */}
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/8">
                        <input
                          type="text"
                          value={enhancePromptMap[idx] || ''}
                          onChange={(e) =>
                            setEnhancePromptMap((prev) => ({ ...prev, [idx]: e.target.value }))
                          }
                          placeholder="Opcional: indica cómo ampliar o modificar esta escena con IA..."
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#121722] border border-white/10 text-xs text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          disabled={busySceneIdx !== null}
                          onClick={() => handleAiEnhanceScene(idx)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-medium text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {busySceneIdx === idx ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {busySceneIdx === idx ? 'Ampliando...' : 'Ampliar / Mejorar Escena con IA'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'story' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <label className="text-slate-400">Título de la Producción</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Género</label>
                <input
                  type="text"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Sello de Estudio</label>
                <input
                  type="text"
                  value={studioStyle}
                  onChange={(e) => setStudioStyle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-slate-400">Calidad</label>
                  <select
                    value={resolution}
                    onChange={(e) =>
                      setResolution(e.target.value as CreativeProduction['resolution'])
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                  >
                    <option value="5K">5K High HD</option>
                    <option value="4K">4K UHD</option>
                    <option value="1080p">1080p</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-slate-400">Clasif.</label>
                  <input
                    type="text"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-slate-400">BPM</label>
                  <input
                    type="number"
                    min={60}
                    max={200}
                    value={bpm}
                    onChange={(e) => setBpm(Number(e.target.value) || 96)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Plataforma de Estreno</label>
                <input
                  type="text"
                  value={targetPlatform}
                  onChange={(e) => setTargetPlatform(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Modo Visual por Defecto</label>
                <select
                  value={visualMode}
                  onChange={(e) => {
                    const next = e.target.value as 'cinema' | 'cartoon';
                    setVisualMode(next);
                    setScenes((prev) => prev.map((sc) => ({ ...sc, visualMode: next })));
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                >
                  <option value="cinema">Cine Realista 5K (Fotos + Ken Burns)</option>
                  <option value="cartoon">Muñequito Animado 2D (Disney / Serie Guía)</option>
                </select>
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-slate-400">Logline (Gancho Comercial)</label>
                <input
                  type="text"
                  value={logline}
                  onChange={(e) => setLogline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                />
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-slate-400">Sinopsis &amp; Argumento Completo</label>
                <textarea
                  rows={6}
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Prompt de Banda Sonora</label>
                <textarea
                  rows={3}
                  value={soundtrackPrompt}
                  onChange={(e) => setSoundtrackPrompt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-400">Ritmo / Batería Musical</label>
                <select
                  value={drumStyle}
                  onChange={(e) => setDrumStyle(e.target.value as DrumStyle)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white"
                >
                  <option value="pop">Pop Cinematográfico</option>
                  <option value="synthwave">Synthwave</option>
                  <option value="reggaeton">Reggaetón</option>
                  <option value="trap">Trap</option>
                  <option value="house">House</option>
                  <option value="lofi">Lo-Fi</option>
                  <option value="rock">Rock</option>
                  <option value="afrobeat">Afrobeat</option>
                </select>
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-slate-400">Letra de Canción Tema</label>
                <textarea
                  rows={6}
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-white font-mono"
                />
              </div>
            </div>
          )}

          {section === 'cast' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">
                  Edita, agrega o elimina personajes principales de tu película o serie.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setCharacters((prev) => [
                      ...prev,
                      {
                        name: `Personaje ${prev.length + 1}`,
                        role: 'Reparto Principal',
                        description: 'Descripción del personaje y su arco en la historia.',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/12 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar Personaje</span>
                </button>
              </div>

              <div className="space-y-3">
                {characters.map((ch, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-white/10 bg-[#0B0E14] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs"
                  >
                    <div className="md:col-span-4 space-y-1">
                      <label className="text-slate-400">Nombre</label>
                      <input
                        type="text"
                        value={ch.name}
                        onChange={(e) =>
                          setCharacters((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                      />
                    </div>
                    <div className="md:col-span-4 space-y-1">
                      <label className="text-slate-400">Rol / Cargo</label>
                      <input
                        type="text"
                        value={ch.role}
                        onChange={(e) =>
                          setCharacters((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, role: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                      />
                    </div>
                    <div className="md:col-span-3 space-y-1">
                      <label className="text-slate-400">Foto Real del Personaje</label>
                      <div className="flex items-center gap-2">
                        {ch.avatarUrl && (
                          <img
                            src={ch.avatarUrl}
                            alt={ch.name}
                            className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
                          />
                        )}
                        <select
                          value={
                            REAL_CAST_PRESETS.some((p) => p.url === ch.avatarUrl)
                              ? ch.avatarUrl
                              : ch.avatarUrl
                              ? '__custom__'
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value === '__custom__') return;
                            const chosen = REAL_CAST_PRESETS.find((p) => p.url === e.target.value);
                            setCharacters((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      avatarUrl: e.target.value || undefined,
                                      cartoonTone: chosen?.cartoonTone || item.cartoonTone,
                                    }
                                  : item
                              )
                            );
                          }}
                          className="flex-1 px-2.5 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                        >
                          <option value="">Sin foto / Avatar IA</option>
                          {ch.avatarUrl &&
                            !REAL_CAST_PRESETS.some((p) => p.url === ch.avatarUrl) && (
                              <option value="__custom__">Foto Subida</option>
                            )}
                          {REAL_CAST_PRESETS.map((preset) => (
                            <option key={preset.id} value={preset.url}>
                              {preset.name}
                            </option>
                          ))}
                        </select>
                        <label
                          title="Subir foto propia del personaje"
                          className="p-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 cursor-pointer shrink-0"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              if (!e.target.files?.length) return;
                              const res = await prepareStoryMediaFiles(e.target.files);
                              if (res[0]?.previewUrl) {
                                setCharacters((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, avatarUrl: res[0].previewUrl } : item
                                  )
                                );
                              }
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    <div className="md:col-span-1 flex items-end justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setCharacters((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="md:col-span-12 space-y-1">
                      <label className="text-slate-400">Descripción</label>
                      <textarea
                        rows={2}
                        value={ch.description}
                        onChange={(e) =>
                          setCharacters((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, description: e.target.value } : item
                            )
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#121722] border border-white/10 text-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
