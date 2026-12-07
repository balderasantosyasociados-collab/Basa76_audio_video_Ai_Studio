import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Cpu,
  Radio,
  Sparkles,
  Upload,
  Pencil,
  Trash2,
  Play,
  Shuffle,
  Globe,
  RefreshCw,
  Download,
  ExternalLink,
  Mic,
  TrendingUp,
  Check,
  Copy,
  Loader2,
  CalendarClock,
  Plus,
  X,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import {
  AiGeneratedSong,
  BandBItem,
  BandBState,
  BroadcastProgramSlot,
  CreativeProduction,
  DrumStyle,
  MonetizationCampaign,
  NavSection,
  StreamlitBridgeState,
  Track,
} from '../types/radio';
import { formatTime } from '../utils/id3Parser';

interface MasterControlAndStreamlitViewProps {
  user: User | null;
  tracks: Track[];
  aiSongs: AiGeneratedSong[];
  userProductions: CreativeProduction[];
  publicCatalog: CreativeProduction[];
  bandB: BandBState;
  currentTrack: Track | null;
  isBandAPlaying: boolean;
  streamlitStatus: StreamlitBridgeState;
  onUpdateStreamlitUrl: (url: string) => void;
  onToggleStreamlitAutoSync: () => void;
  onSyncNow: () => Promise<void>;
  onPlayBandA: (trackId: string) => void;
  onPlayBandBItem: (item: BandBItem) => void;
  onUpdateTrack: (track: Track) => void;
  onDeleteTrack: (id: string) => void;
  onDeleteAiSong: (id: string) => Promise<void>;
  onPublishAiSong: (song: AiGeneratedSong, playImmediately?: boolean) => Promise<void>;
  onUpdateProductionMetadata: (
    production: CreativeProduction,
    updates: {
      title: string;
      genre: string;
      logline: string;
      synopsis: string;
      lyrics: string;
      studioStyle: string;
      targetPlatform: string;
      resolution: CreativeProduction['resolution'];
      bpm: number;
      drumStyle: DrumStyle;
    }
  ) => Promise<void>;
  onTogglePublicCatalog: (production: CreativeProduction, makePublic: boolean) => Promise<void>;
  onDeleteProduction: (productionId: string) => Promise<void>;
  onOpenUpload: () => void;
  onNavigateSection: (sec: NavSection) => void;
}

type MasterTab = 'master' | 'streamlit' | 'programacion' | 'monetization';

interface MasterDirectorOutput {
  executiveSummary: string;
  recommendedGlobalGenre: string;
  nextMusicPrompt: string;
  nextCinemaIdea: string;
  liveHostAnnouncement: string;
  programSchedule: BroadcastProgramSlot[];
}

export const MasterControlAndStreamlitView: React.FC<MasterControlAndStreamlitViewProps> = ({
  user,
  tracks,
  aiSongs,
  userProductions,
  publicCatalog,
  bandB,
  currentTrack,
  isBandAPlaying,
  streamlitStatus,
  onUpdateStreamlitUrl,
  onToggleStreamlitAutoSync,
  onSyncNow,
  onPlayBandA,
  onPlayBandBItem,
  onUpdateTrack,
  onDeleteTrack,
  onDeleteAiSong,
  onPublishAiSong,
  onUpdateProductionMetadata,
  onTogglePublicCatalog,
  onDeleteProduction,
  onOpenUpload,
  onNavigateSection,
}) => {
  const [activeTab, setActiveTab] = useState<MasterTab>('master');

  // Master AI Director
  const [directive, setDirective] = useState(
    'Mantener emisión 24/7 con música global variada, estrenos en Banda A y archivo cinematográfico aleatorio en Banda B.'
  );
  const [autoMasterPilot, setAutoMasterPilot] = useState(false);
  const [directorLoading, setDirectorLoading] = useState(false);
  const [directorOutput, setDirectorOutput] = useState<MasterDirectorOutput | null>(null);
  const [directorError, setDirectorError] = useState<string | null>(null);

  // Full Catalog Manager
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'tracks' | 'ai' | 'cinema'>('all');
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [editingProd, setEditingProd] = useState<CreativeProduction | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [validatedIds, setValidatedIds] = useState<Set<string>>(() => new Set());

  // Streamlit Bridge & Schedule
  const [programSlots, setProgramSlots] = useState<BroadcastProgramSlot[]>([]);
  const [newSlotTime, setNewSlotTime] = useState('22:00 - 00:00');
  const [newSlotTitle, setNewSlotTitle] = useState('Sesión Nocturna Dual-Band');
  const [newSlotBand, setNewSlotBand] = useState<BroadcastProgramSlot['band']>('Dual-Band Simultáneo');
  const [newSlotGenre, setNewSlotGenre] = useState('Global Mix');
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [pingResult, setPingResult] = useState<string | null>(null);
  const [streamingSnapshot, setStreamingSnapshot] = useState<Record<string, unknown> | null>(null);
  const [liveManifest, setLiveManifest] = useState<{
    version: string;
    stationName: string;
    menus: string[];
    genres: string[];
    autoAiActive: boolean;
    playlistCount: number;
    programacionCount: number;
    updatedAt: number;
  } | null>(null);
  const [githubConfigured, setGithubConfigured] = useState(false);
  const [githubRepo, setGithubRepo] = useState('');
  const [githubSyncing, setGithubSyncing] = useState(false);
  const [githubSyncResult, setGithubSyncResult] = useState<{
    ok: boolean;
    text: string;
    files?: { path: string; status: string }[];
  } | null>(null);

  // Live Locutor IA
  const [locutorText, setLocutorText] = useState(
    'Estás escuchando BASA Radio en vivo y operación Dual-Band para todo el mundo.'
  );
  const [locutorVoice, setLocutorVoice] = useState('Kore');
  const [locutorBusy, setLocutorBusy] = useState(false);
  const [locutorAudioUrl, setLocutorAudioUrl] = useState<string | null>(null);
  const [locutorError, setLocutorError] = useState<string | null>(null);

  // Monetization Engine
  const [monetizeIdea, setMonetizeIdea] = useState('');
  const [monetizeFormat, setMonetizeFormat] = useState('Música / Video / Serie 5K');
  const [monetizeGenre, setMonetizeGenre] = useState('Global Multiplataforma');
  const [monetizeGoal, setMonetizeGoal] = useState('Monetización Total (YouTube, TikTok, Instagram, Spotify)');
  const [monetizing, setMonetizing] = useState(false);
  const [monetizeError, setMonetizeError] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<MonetizationCampaign[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const mergedProductions = useMemo(() => {
    const map = new Map<string, CreativeProduction>();
    for (const p of userProductions) map.set(p.id, p);
    for (const p of publicCatalog) {
      if (!map.has(p.id)) map.set(p.id, p);
    }
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [userProductions, publicCatalog]);

  const fetchScheduleAndStreaming = useCallback(async () => {
    try {
      const [progResp, streamResp, manifestResp, ghResp] = await Promise.all([
        fetch('/programacion'),
        fetch('/streaming'),
        fetch('/api/streamlit/live-manifest'),
        fetch('/api/github/status'),
      ]);
      if (progResp.ok) {
        const progData = await progResp.json();
        const parsedSlots = Array.isArray(progData)
          ? progData
          : Array.isArray(progData?.programacion)
          ? progData.programacion
          : Array.isArray(progData?.slots)
          ? progData.slots
          : [];
        setProgramSlots(parsedSlots);
      }
      if (streamResp.ok) {
        const streamData = await streamResp.json();
        setStreamingSnapshot(streamData);
      }
      if (manifestResp.ok) {
        const manifestData = await manifestResp.json();
        setLiveManifest(manifestData);
      }
      if (ghResp.ok) {
        const ghData = (await ghResp.json()) as { configured?: boolean; repo?: string };
        setGithubConfigured(Boolean(ghData.configured));
        if (ghData.repo) {
          setGithubRepo((prev) => prev || ghData.repo || '');
        }
      }
    } catch {
      // ignore background snapshot failure
    }
  }, []);

  useEffect(() => {
    fetchScheduleAndStreaming();
  }, [fetchScheduleAndStreaming]);

  const handleRunLocutor = useCallback(
    async (textOverride?: string) => {
      const script = (textOverride ?? locutorText).trim();
      if (!script) return;
      setLocutorBusy(true);
      setLocutorError(null);
      try {
        const resp = await fetch('/locutor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texto: script, voiceName: locutorVoice }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'No se pudo generar la locución IA.');
        }
        setLocutorAudioUrl(data.url);
        if (data.url) {
          const audio = new Audio(data.url);
          audio.play().catch(() => {});
        }
      } catch (err) {
        setLocutorError(err instanceof Error ? err.message : 'Error generando voz de locutor.');
      } finally {
        setLocutorBusy(false);
      }
    },
    [locutorText, locutorVoice]
  );

  const handleRunMasterDirector = useCallback(async () => {
    setDirectorLoading(true);
    setDirectorError(null);
    try {
      const catalogSummary = `Pistas: ${tracks.length}, IA: ${aiSongs.length}, Cine 5K: ${mergedProductions.length}, Banda A: ${currentTrack?.title || 'En espera'}, Banda B: ${bandB.currentItem?.title || 'Archivo aleatorio'}`;
      const resp = await fetch('/api/ai/master-director', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directive,
          catalogSummary,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Fallo en el Director Master IA.');
      }
      const typed = data as MasterDirectorOutput;
      setDirectorOutput(typed);
      if (Array.isArray(typed.programSchedule)) {
        setProgramSlots(typed.programSchedule);
      }
      if (typed.liveHostAnnouncement) {
        setLocutorText(typed.liveHostAnnouncement);
      }
    } catch (err) {
      setDirectorError(err instanceof Error ? err.message : 'Error ejecutando Dirección Master IA.');
    } finally {
      setDirectorLoading(false);
    }
  }, [
    aiSongs.length,
    bandB.currentItem?.title,
    currentTrack?.title,
    directive,
    mergedProductions.length,
    tracks.length,
  ]);

  // Optional 10s Autonomous Master Pilot refresh
  useEffect(() => {
    if (!autoMasterPilot) return;
    const id = window.setInterval(() => {
      onSyncNow();
      fetchScheduleAndStreaming();
    }, 10000);
    return () => window.clearInterval(id);
  }, [autoMasterPilot, fetchScheduleAndStreaming, onSyncNow]);

  const handlePingStreamlit = async () => {
    setPingResult('Verificando pulso con Streamlit...');
    try {
      await onSyncNow();
      const resp = await fetch('/api/streamlit/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appUrl: streamlitStatus.streamlitAppUrl }),
      });
      const data = await resp.json();
      const ts = data?.streamlit?.lastHeartbeatMs || Date.now();
      if (resp.ok && data.ok) {
        setPingResult(
          `Conexión activa · Sincronizado ${new Date(ts).toLocaleTimeString('es-ES')}`
        );
        await fetchScheduleAndStreaming();
      } else {
        setPingResult('No se recibió respuesta del puente Streamlit.');
      }
    } catch {
      setPingResult('Error de red al probar la conexión.');
    }
  };

  const handleSyncGitHubStreamlit = async () => {
    setGithubSyncing(true);
    setGithubSyncResult(null);
    try {
      await onSyncNow();
      const resp = await fetch('/api/github/sync-streamlit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo: githubRepo.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setGithubSyncResult({
          ok: false,
          text:
            data.error ||
            'No se pudo publicar en GitHub. Verifica GITHUB_TOKEN y GITHUB_REPO en Secrets.',
        });
      } else {
        setGithubSyncResult({
          ok: true,
          text: `Repositorio ${data.repo} actualizado automáticamente. Streamlit Cloud desplegará los cambios en segundos.`,
          files: Array.isArray(data.files) ? data.files : [],
        });
        await fetchScheduleAndStreaming();
      }
    } catch {
      setGithubSyncResult({
        ok: false,
        text: 'Error de red al conectar con el motor de sincronización GitHub.',
      });
    } finally {
      setGithubSyncing(false);
    }
  };

  const handleAddScheduleSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlotTime.trim() || !newSlotTitle.trim()) return;
    setScheduleSaving(true);
    const updated: BroadcastProgramSlot[] = [
      ...programSlots,
      {
        id: `slot-${Date.now()}`,
        timeRange: newSlotTime.trim(),
        showTitle: newSlotTitle.trim(),
        band: newSlotBand,
        genreFocus: newSlotGenre.trim() || 'Global Mix',
        hostMode: 'IA Locutor + Master Control',
        active: true,
      },
    ];
    try {
      const resp = await fetch('/programacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ programacion: updated }),
      });
      if (resp.ok) {
        setProgramSlots(updated);
      }
    } finally {
      setScheduleSaving(false);
    }
  };

  const handleRemoveScheduleSlot = async (id: string) => {
    const updated = programSlots.filter((s) => s.id !== id);
    setProgramSlots(updated);
    await fetch('/programacion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ programacion: updated }),
    }).catch(() => {});
  };

  const handleGenerateMonetization = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!monetizeIdea.trim()) {
      setMonetizeError('Selecciona una obra existente o escribe una idea, frase o tema para monetizar.');
      return;
    }
    setMonetizing(true);
    setMonetizeError(null);
    try {
      const resp = await fetch('/api/ai/monetization-campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workTitle: monetizeIdea.trim().slice(0, 120),
          workFormat: monetizeFormat,
          genre: monetizeGenre,
          goal: monetizeGoal,
          context: monetizeIdea.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo generar el plan de monetización.');
      }
      const campaign: MonetizationCampaign = {
        id: data.id || `camp-${Date.now()}`,
        workTitle: data.workTitle || monetizeIdea.trim().slice(0, 80),
        workFormat: data.workFormat || monetizeFormat,
        estimatedReachLabel: data.estimatedReachLabel || 'Distribución Multi-Red 24/7',
        revenueStreams: Array.isArray(data.revenueStreams) ? data.revenueStreams : [],
        networks: Array.isArray(data.networks) ? data.networks : [],
        automationChecklist: Array.isArray(data.automationChecklist) ? data.automationChecklist : [],
        createdAtMs: data.createdAtMs || Date.now(),
      };
      setCampaigns((prev) => [campaign, ...prev]);
    } catch (err) {
      setMonetizeError(err instanceof Error ? err.message : 'Error generando plan multi-red.');
    } finally {
      setMonetizing(false);
    }
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const filteredTracks = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return tracks.filter((t) => {
      if (catalogFilter === 'cinema') return false;
      if (catalogFilter === 'ai' && !t.isAiGenerated) return false;
      if (catalogFilter === 'tracks' && t.isAiGenerated) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q)
      );
    });
  }, [tracks, catalogFilter, catalogSearch]);

  const filteredProds = useMemo(() => {
    if (catalogFilter === 'tracks' || catalogFilter === 'ai') return [];
    const q = catalogSearch.trim().toLowerCase();
    return mergedProductions.filter((p) => {
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.genre.toLowerCase().includes(q) ||
        p.studioStyle.toLowerCase().includes(q)
      );
    });
  }, [mergedProductions, catalogFilter, catalogSearch]);

  const toggleValidated = (id: string) => {
    setValidatedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-tabs */}
      <section className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-amber-300 font-semibold">Control Master &amp; Puente Streamlit</span>
              <span aria-hidden="true">·</span>
              <span>
                Banda A: {isBandAPlaying ? 'Al Aire' : 'Pausa'} · Banda B: {bandB.isPlaying ? 'Al Aire' : 'Pausa'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {streamlitStatus.connected ? 'Streamlit Conectado' : 'Listo para Sincronizar'}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-white tracking-tight">
              Gestión Master IA, Streamlit Autónomo y Monetización Multi-Red
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-medium text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir Música</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('ai-studio')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Producir Tema IA</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/8">
          {(
            [
              { id: 'master', label: 'Director Master IA & Catálogo', icon: Cpu },
              { id: 'streamlit', label: 'Conexión Autónoma Streamlit', icon: Radio },
              { id: 'programacion', label: 'Programación 24/7 & Locutor IA', icon: CalendarClock },
              { id: 'monetization', label: 'Motor de Monetización Multi-Red', icon: TrendingUp },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-rose-600 text-white'
                    : 'bg-[#0B0E14] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: MASTER AI DIRECTOR + FULL OWNER CATALOG */}
      {activeTab === 'master' && (
        <div className="space-y-6">
          {/* Master AI Director */}
          <div className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Director Master IA (Autónomo + Acceso Total del Propietario)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Indica una directriz global para dirigir Banda A, Banda B, programación 24/7 y locución en vivo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAutoMasterPilot((v) => !v)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                  autoMasterPilot
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#0B0E14] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                Piloto Master 24/7: {autoMasterPilot ? 'ACTIVO' : 'MANUAL'}
              </button>
            </div>

            <div className="flex flex-col md:flex-row gap-3">
              <input
                type="text"
                value={directive}
                onChange={(e) => setDirective(e.target.value)}
                placeholder="Ej. Alternar Salsa, Afrobeats y Estrenos 5K con cápsulas informativas..."
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0B0E14] border border-white/10 text-sm text-white"
              />
              <button
                type="button"
                disabled={directorLoading}
                onClick={handleRunMasterDirector}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                {directorLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Cpu className="w-4 h-4" />
                )}
                <span>Ejecutar Dirección Master IA</span>
              </button>
            </div>

            {directorError && <p className="text-xs text-rose-400">{directorError}</p>}

            {directorOutput && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-white/8">
                <div className="rounded-lg bg-[#0B0E14] border border-white/10 p-4 space-y-2">
                  <p className="text-xs font-semibold text-amber-300">
                    Estrategia en Curso · Género Global: {directorOutput.recommendedGlobalGenre}
                  </p>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {directorOutput.executiveSummary}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Próximo Tema Banda A: {directorOutput.nextMusicPrompt}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Próxima Serie/Película 5K: {directorOutput.nextCinemaIdea}
                  </p>
                </div>

                <div className="rounded-lg bg-[#0B0E14] border border-white/10 p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-rose-300">Guion de Locución en Vivo</p>
                  <p className="text-xs text-slate-200 italic">
                    &ldquo;{directorOutput.liveHostAnnouncement}&rdquo;
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={locutorBusy}
                      onClick={() => handleRunLocutor(directorOutput.liveHostAnnouncement)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Emitir Locución IA Ahora</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateSection('creative-studio')}
                      className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/12 text-xs text-slate-200 cursor-pointer"
                    >
                      Abrir Espacio Creativo 5K
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Master Owner Catalog Override */}
          <div className="rounded-xl border border-white/10 bg-[#121722] overflow-hidden">
            <div className="p-5 border-b border-white/8 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Catálogo Maestro (Validar, Cargar, Editar, Publicar o Borrar)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Control absoluto sobre todas tus pistas, temas IA, películas y series guardadas.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Filtrar título, artista o género..."
                  className="px-3 py-1.5 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white w-52"
                />
                <div className="flex items-center p-0.5 rounded-lg bg-[#0B0E14] border border-white/10">
                  {(
                    [
                      { id: 'all', label: 'Todo' },
                      { id: 'tracks', label: 'Pistas' },
                      { id: 'ai', label: 'IA' },
                      { id: 'cinema', label: 'Cine 5K' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCatalogFilter(f.id)}
                      className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                        catalogFilter === f.id
                          ? 'bg-rose-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="divide-y divide-white/6 max-h-[540px] overflow-y-auto">
              {filteredTracks.map((track) => {
                const isValidated = validatedIds.has(track.id);
                const matchingAi = aiSongs.find((s) => s.publishedTrackId === track.id);
                return (
                  <div
                    key={track.id}
                    className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-white/[0.02]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className={track.isAiGenerated ? 'text-rose-400 font-semibold' : 'text-amber-300 font-semibold'}>
                          {track.isAiGenerated ? 'TEMA IA' : track.isJingle ? 'JINGLE' : 'PISTA RADIO'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{track.genre}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatTime(track.duration)}</span>
                        {isValidated && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-semibold">Validado Master</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-white truncate mt-0.5">{track.title}</p>
                      <p className="text-xs text-slate-400 truncate">{track.artist} · {track.album}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleValidated(track.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-medium cursor-pointer ${
                          isValidated
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-[#0B0E14] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isValidated ? 'Validado' : 'Validar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlayBandA(track.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Banda A</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPlayBandBItem({
                            id: `track:${track.id}`,
                            sourceKind: track.isAiGenerated ? 'ai_song' : 'track',
                            title: track.title,
                            subtitle: `${track.artist} · ${track.album}`,
                            genre: track.genre,
                            duration: track.duration,
                            coverUrl: track.coverUrl,
                            trackRefId: track.id,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-600/80 hover:bg-amber-500 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Shuffle className="w-3 h-3" />
                        <span>Banda B</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMonetizeIdea(`${track.title} — ${track.artist} (${track.genre})`);
                          setMonetizeFormat(track.isAiGenerated ? 'Música IA' : 'Pista Musical');
                          setMonetizeGenre(track.genre);
                          setActiveTab('monetization');
                        }}
                        title="Monetizar en Redes"
                        className="p-1.5 rounded-md text-slate-300 hover:text-amber-300 hover:bg-white/8 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTrack(track)}
                        title="Editar metadatos"
                        className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTrack(track.id);
                          if (matchingAi) onDeleteAiSong(matchingAi.id).catch(() => {});
                        }}
                        title="Eliminar"
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-white/8 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredProds.map((prod) => {
                const isOwner = Boolean(user && prod.ownerId === user.uid);
                const isValidated = validatedIds.has(prod.id);
                return (
                  <div
                    key={prod.id}
                    className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-white/[0.02]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="text-amber-300 font-semibold">
                          {prod.format.toUpperCase()} · {prod.resolution}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{prod.genre}</span>
                        <span aria-hidden="true">·</span>
                        <span>{prod.isPublicCatalog ? 'Cartelera 5K Pública' : 'Privado'}</span>
                        {isValidated && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-semibold">Validado Master</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-white truncate mt-0.5">{prod.title}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {prod.studioStyle} · {prod.logline}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleValidated(prod.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-medium cursor-pointer ${
                          isValidated
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-[#0B0E14] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isValidated ? 'Validado' : 'Validar'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onPlayBandBItem({
                            id: `cinema:${prod.id}`,
                            sourceKind: 'cinema',
                            title: prod.title,
                            subtitle: `${prod.format.toUpperCase()} · ${prod.studioStyle}`,
                            genre: prod.genre,
                            duration: 36,
                            production: prod,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-600/80 hover:bg-amber-500 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Shuffle className="w-3 h-3" />
                        <span>Sonar en Banda B</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMonetizeIdea(`${prod.title}: ${prod.logline}`);
                          setMonetizeFormat(`${prod.format.toUpperCase()} ${prod.resolution}`);
                          setMonetizeGenre(prod.genre);
                          setActiveTab('monetization');
                        }}
                        title="Monetizar en Redes"
                        className="p-1.5 rounded-md text-slate-300 hover:text-amber-300 hover:bg-white/8 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>

                      {isOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => onTogglePublicCatalog(prod, !prod.isPublicCatalog)}
                            title={prod.isPublicCatalog ? 'Retirar de Cartelera 5K' : 'Publicar en Cartelera 5K'}
                            className={`p-1.5 rounded-md cursor-pointer ${
                              prod.isPublicCatalog
                                ? 'text-emerald-400 bg-emerald-500/10'
                                : 'text-slate-300 hover:text-white hover:bg-white/8'
                            }`}
                          >
                            <Globe className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingProd(prod)}
                            title="Editar producción"
                            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduction(prod.id)}
                            title="Eliminar producción"
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-white/8 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {filteredTracks.length === 0 && filteredProds.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">
                  No se encontraron elementos con ese filtro.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STREAMLIT AUTONOMOUS CLOUD BRIDGE */}
      {activeTab === 'streamlit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Motor Autónomo GitHub &rarr; Streamlit Cloud (100% Online)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Genera el motor Python (<span className="font-mono text-slate-200">basa_ai_engine.py</span>), el espejo completo (<span className="font-mono text-slate-200">app.py</span>) y el flujo automático de GitHub para que Streamlit lea cada cambio en vivo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleStreamlitAutoSync}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                    streamlitStatus.autoSyncEnabled
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#0B0E14] border-white/10 text-slate-400'
                  }`}
                >
                  Auto-Sync 5s: {streamlitStatus.autoSyncEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs text-slate-400">URL de tu Panel Streamlit</label>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateStreamlitUrl('https://basa76-audio-video-ai-studio.streamlit.app/')
                      }
                      className="text-amber-300 hover:underline cursor-pointer"
                    >
                      basa76-audio-video-ai-studio
                    </button>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateStreamlitUrl('https://basa-radio-o-emisora-online.streamlit.app/')
                      }
                      className="text-slate-400 hover:text-white hover:underline cursor-pointer"
                    >
                      basa-radio-o-emisora-online
                    </button>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={streamlitStatus.streamlitAppUrl}
                    onChange={(e) => onUpdateStreamlitUrl(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white font-mono"
                  />
                  <a
                    href={streamlitStatus.streamlitAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-medium text-white whitespace-nowrap shrink-0"
                  >
                    <span>Abrir Streamlit</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* 1-Click Server-Side GitHub Auto-Push */}
              <div className="rounded-lg bg-[#0B0E14] border border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-white">
                      Publicación Automática Directa a GitHub (Servidor)
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {githubConfigured
                        ? 'GITHUB_TOKEN detectado en Secrets del servidor. Listo para enviar los 5 archivos.'
                        : 'Configura GITHUB_TOKEN y GITHUB_REPO en el panel Secrets de AI Studio para activar el envío automático en 1 clic.'}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold whitespace-nowrap ${
                      githubConfigured ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {githubConfigured ? 'Secrets Activos' : 'Secrets Pendientes'}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={githubRepo}
                    onChange={(e) => setGithubRepo(e.target.value)}
                    placeholder="propietario/repositorio (ej. basa76/basa-radio-streamlit)"
                    className="flex-1 px-3.5 py-2 rounded-lg bg-[#121722] border border-white/10 text-xs text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSyncGitHubStreamlit}
                    disabled={githubSyncing}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {githubSyncing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {githubSyncing ? 'Publicando a GitHub...' : 'Publicar Engine y App a GitHub'}
                    </span>
                  </button>
                </div>

                {githubSyncResult && (
                  <div
                    className={`rounded-lg px-3.5 py-2.5 text-xs border space-y-1.5 ${
                      githubSyncResult.ok
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    <p>{githubSyncResult.text}</p>
                    {githubSyncResult.files && githubSyncResult.files.length > 0 && (
                      <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-emerald-200/90">
                        {githubSyncResult.files.map((f) => (
                          <span key={f.path}>
                            {f.path}: {f.status}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Manual / Automated File Exports */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-white">
                  Archivos del Motor Python &amp; Auto-Actualización GitHub
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0B0E14] border border-white/10 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-white truncate">app.py</p>
                      <p className="text-[11px] text-slate-400 truncate">Espejo AI Studio + Menú 9 módulos</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const text = await fetch('/api/streamlit/export-app').then((r) => r.text());
                            await copyText('streamlit-app-py', text);
                          } catch {
                            // ignore
                          }
                        }}
                        title="Copiar app.py"
                        className="p-1.5 rounded-md bg-white/8 hover:bg-white/12 text-slate-200 cursor-pointer"
                      >
                        {copiedId === 'streamlit-app-py' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <a
                        href="/api/streamlit/export-app"
                        download="app.py"
                        title="Descargar app.py"
                        className="p-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0B0E14] border border-white/10 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-white truncate">basa_ai_engine.py</p>
                      <p className="text-[11px] text-slate-400 truncate">Motor autónomo IA, música y cine</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const text = await fetch('/api/streamlit/export-engine').then((r) => r.text());
                            await copyText('streamlit-engine-py', text);
                          } catch {
                            // ignore
                          }
                        }}
                        title="Copiar basa_ai_engine.py"
                        className="p-1.5 rounded-md bg-white/8 hover:bg-white/12 text-slate-200 cursor-pointer"
                      >
                        {copiedId === 'streamlit-engine-py' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <a
                        href="/api/streamlit/export-engine"
                        download="basa_ai_engine.py"
                        title="Descargar basa_ai_engine.py"
                        className="p-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0B0E14] border border-white/10 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-white truncate">auto_sync_basa.yml</p>
                      <p className="text-[11px] text-slate-400 truncate">.github/workflows (cada 30 min)</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const text = await fetch('/api/streamlit/export-workflow').then((r) => r.text());
                            await copyText('streamlit-workflow-yml', text);
                          } catch {
                            // ignore
                          }
                        }}
                        title="Copiar auto_sync_basa.yml"
                        className="p-1.5 rounded-md bg-white/8 hover:bg-white/12 text-slate-200 cursor-pointer"
                      >
                        {copiedId === 'streamlit-workflow-yml' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <a
                        href="/api/streamlit/export-workflow"
                        download="auto_sync_basa.yml"
                        title="Descargar auto_sync_basa.yml"
                        className="p-1.5 rounded-md bg-amber-600 hover:bg-amber-500 text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0B0E14] border border-white/10 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-white truncate">.streamlit/config.toml</p>
                      <p className="text-[11px] text-slate-400 truncate">Tema oscuro idéntico a Studio</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href="/api/streamlit/export-config"
                        download="config.toml"
                        title="Descargar config.toml"
                        className="p-1.5 rounded-md bg-white/10 hover:bg-white/15 text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handlePingStreamlit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sincronizar y Probar Pulso</span>
                </button>
                <span className="text-[11px] text-slate-400">
                  En GitHub Actions agrega el secreto <span className="font-mono text-slate-200">BASA_BACKEND_URL</span> una sola vez para auto-actualización continua.
                </span>
              </div>

              {pingResult && (
                <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3.5 py-2">
                  {pingResult}
                </p>
              )}

              <div className="rounded-lg bg-[#0B0E14] border border-white/10 p-4 space-y-2 text-xs">
                <p className="font-semibold text-white">Endpoints Activos del Motor Autónomo</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[11px] text-slate-300">
                  <div>GET /api/streamlit/live-manifest</div>
                  <div>GET /api/streamlit/export-engine</div>
                  <div>GET /api/streamlit/export-workflow</div>
                  <div>POST /api/github/sync-streamlit</div>
                  <div>GET /streaming · POST /locutor</div>
                  <div>GET /playlist · GET /programacion</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-white">
                  Manifiesto Dinámico (/api/streamlit/live-manifest)
                </h4>
                <button
                  type="button"
                  onClick={fetchScheduleAndStreaming}
                  className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  Refrescar
                </button>
              </div>
              {liveManifest ? (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>{liveManifest.stationName}</span>
                    <span className="font-mono text-amber-300">v{liveManifest.version}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#0B0E14] border border-white/10 p-3 text-center">
                    <div>
                      <p className="text-[11px] text-slate-400">Menús</p>
                      <p className="font-semibold text-white">{liveManifest.menus.length}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Géneros</p>
                      <p className="font-semibold text-white">{liveManifest.genres.length}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Pistas</p>
                      <p className="font-semibold text-white">{liveManifest.playlistCount}</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Menús leídos por Streamlit: {liveManifest.menus.join(' · ')}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Cargando manifiesto en vivo...</p>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-white">Estado en Vivo (/streaming)</h4>
              </div>
              <pre className="rounded-lg bg-[#0B0E14] border border-white/10 p-3.5 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-72">
                {JSON.stringify(
                  streamingSnapshot || {
                    estado: isBandAPlaying || bandB.isPlaying ? 'En vivo' : 'En espera',
                    bandA: currentTrack?.title || 'Sin pista',
                    bandB: bandB.currentItem?.title || 'Sin pista',
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 24/7 PROGRAMMING SCHEDULE & LIVE AI ANNOUNCER */}
      {activeTab === 'programacion' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#121722] p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                Parrilla de Programación 24/7 (Sincronizada con Streamlit)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Define franjas horarias para Banda A, Banda B o emisión Dual-Band simultánea.
              </p>
            </div>

            <div className="divide-y divide-white/8 rounded-lg bg-[#0B0E14] border border-white/10">
              {programSlots.map((slot) => (
                <div key={slot.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-slate-400">
                      <span className="font-mono text-amber-300">{slot.timeRange}</span>
                      <span aria-hidden="true">·</span>
                      <span>{slot.band}</span>
                    </div>
                    <p className="font-semibold text-white truncate mt-0.5">{slot.showTitle}</p>
                    <p className="text-slate-400 truncate">
                      {slot.genreFocus} · {slot.hostMode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveScheduleSlot(slot.id)}
                    className="p-1.5 rounded text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddScheduleSlot} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/8">
              <input
                type="text"
                value={newSlotTime}
                onChange={(e) => setNewSlotTime(e.target.value)}
                placeholder="Horario (ej. 22:00 - 00:00)"
                className="px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white font-mono"
              />
              <input
                type="text"
                value={newSlotTitle}
                onChange={(e) => setNewSlotTitle(e.target.value)}
                placeholder="Nombre del programa"
                className="px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
              />
              <select
                value={newSlotBand}
                onChange={(e) => setNewSlotBand(e.target.value as BroadcastProgramSlot['band'])}
                className="px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
              >
                <option value="Dual-Band Simultáneo">Dual-Band Simultáneo</option>
                <option value="Band A · Estrenos">Band A · Estrenos</option>
                <option value="Band B · Aleatorio">Band B · Aleatorio</option>
              </select>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSlotGenre}
                  onChange={(e) => setNewSlotGenre(e.target.value)}
                  placeholder="Género"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={scheduleSaving}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir</span>
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#121722] p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-white">Locutor IA en Vivo (/locutor)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Genera y reproduce cápsulas de voz profesional al instante en WAV compatible con Streamlit.
              </p>
            </div>

            <textarea
              rows={4}
              value={locutorText}
              onChange={(e) => setLocutorText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0E14] border border-white/10 text-sm text-white"
            />

            <div className="flex items-center gap-3">
              <select
                value={locutorVoice}
                onChange={(e) => setLocutorVoice(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
              >
                <option value="Kore">Voz Femenina Clara (Kore)</option>
                <option value="Puck">Voz Dinámica Radio (Puck)</option>
                <option value="Fenrir">Voz Urbana Grave (Fenrir)</option>
                <option value="Zephyr">Voz Suave Nocturna (Zephyr)</option>
              </select>
              <button
                type="button"
                disabled={locutorBusy}
                onClick={() => handleRunLocutor()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                {locutorBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
                <span>Generar Voz IA</span>
              </button>
            </div>

            {locutorError && <p className="text-xs text-rose-400">{locutorError}</p>}

            {locutorAudioUrl && (
              <div className="rounded-lg bg-[#0B0E14] border border-white/10 p-3 space-y-2">
                <p className="text-xs text-emerald-300">Locución lista para aire</p>
                <audio controls src={locutorAudioUrl} className="w-full h-9" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: AUTOMATED SOCIAL MONETIZATION ENGINE */}
      {activeTab === 'monetization' && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateMonetization}
            className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-4"
          >
            <div>
              <h3 className="text-base font-semibold text-white">
                Motor de Monetización y Publicación Multi-Red (YouTube · TikTok · Instagram · Facebook · Spotify)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Convierte cualquier idea, frase, tema musical o película/serie 5K en una campaña lista para monetizar en todas las redes.
              </p>
            </div>

            <textarea
              rows={3}
              value={monetizeIdea}
              onChange={(e) => setMonetizeIdea(e.target.value)}
              placeholder="Escribe una idea, frase o título de canción/serie/película (o pulsa el icono Compartir en el Catálogo Maestro)..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0E14] border border-white/10 text-sm text-white"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Formato</label>
                <input
                  type="text"
                  value={monetizeFormat}
                  onChange={(e) => setMonetizeFormat(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Género / Estilo</label>
                <input
                  type="text"
                  value={monetizeGenre}
                  onChange={(e) => setMonetizeGenre(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Objetivo Comercial</label>
                <input
                  type="text"
                  value={monetizeGoal}
                  onChange={(e) => setMonetizeGoal(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            {monetizeError && <p className="text-xs text-rose-400">{monetizeError}</p>}

            <button
              type="submit"
              disabled={monetizing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
            >
              {monetizing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <TrendingUp className="w-4 h-4" />
              )}
              <span>Generar Campaña de Monetización Multi-Red</span>
            </button>
          </form>

          {campaigns.map((camp) => (
            <div key={camp.id} className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
                <div>
                  <p className="text-xs text-amber-300 font-semibold">
                    {camp.workFormat} · {camp.estimatedReachLabel}
                  </p>
                  <h4 className="text-lg font-bold text-white">{camp.workTitle}</h4>
                </div>
                <div className="text-xs text-slate-300">
                  {camp.revenueStreams.join(' · ')}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {camp.networks.map((net) => {
                  const key = `${camp.id}-${net.platform}`;
                  const bundle = `${net.headline}\n\n${net.caption}\n\nGuion gancho: ${net.hookScript}\n\n${net.hashtags.join(' ')}`;
                  return (
                    <div
                      key={net.platform}
                      className="rounded-lg bg-[#0B0E14] border border-white/10 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-rose-400">{net.platform}</span>
                          <span className="text-slate-400 truncate">{net.scheduleSlot}</span>
                        </div>
                        <p className="text-sm font-semibold text-white">{net.headline}</p>
                        <p className="text-xs text-slate-300 leading-relaxed">{net.caption}</p>
                        <p className="text-[11px] text-amber-300/90">
                          Modelo: {net.monetizationModel}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Gancho 3s: {net.hookScript}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono">
                          {net.hashtags.join(' ')}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => copyText(key, bundle)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-white/8 hover:bg-white/12 text-xs font-medium text-white cursor-pointer"
                      >
                        {copiedId === key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === key ? 'Copiado para Publicar' : 'Copiar Kit de Publicación'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {camp.automationChecklist.length > 0 && (
                <div className="rounded-lg bg-[#0B0E14] border border-white/8 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-white">Pasos de Activación de Ingresos</p>
                  <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
                    {camp.automationChecklist.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Track Metadata Inline Edit Modal */}
      {editingTrack && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateTrack(editingTrack);
              setEditingTrack(null);
            }}
            className="w-full max-w-md rounded-xl border border-white/15 bg-[#121722] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Editar Pista Master</h3>
              <button
                type="button"
                onClick={() => setEditingTrack(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Título</label>
                <input
                  type="text"
                  required
                  value={editingTrack.title}
                  onChange={(e) => setEditingTrack({ ...editingTrack, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Artista</label>
                <input
                  type="text"
                  required
                  value={editingTrack.artist}
                  onChange={(e) => setEditingTrack({ ...editingTrack, artist: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Género</label>
                <input
                  type="text"
                  required
                  value={editingTrack.genre}
                  onChange={(e) => setEditingTrack({ ...editingTrack, genre: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-sm text-white"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingTrack.isJingle}
                  onChange={(e) => setEditingTrack({ ...editingTrack, isJingle: e.target.checked })}
                  className="accent-rose-500"
                />
                <span>Marcar como Jingle / Pisador de Estudio</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTrack(null)}
                className="px-4 py-2 rounded-lg text-xs text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Production Metadata Inline Edit Modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingEdit(true);
              try {
                await onUpdateProductionMetadata(editingProd, {
                  title: editingProd.title,
                  genre: editingProd.genre,
                  logline: editingProd.logline,
                  synopsis: editingProd.synopsis,
                  lyrics: editingProd.lyrics,
                  studioStyle: editingProd.studioStyle,
                  targetPlatform: editingProd.targetPlatform,
                  resolution: editingProd.resolution,
                  bpm: editingProd.bpm,
                  drumStyle: editingProd.drumStyle,
                });
                setEditingProd(null);
              } finally {
                setSavingEdit(false);
              }
            }}
            className="w-full max-w-lg rounded-xl border border-white/15 bg-[#121722] p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Editar Producción 5K Master</h3>
              <button
                type="button"
                onClick={() => setEditingProd(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Título</label>
                <input
                  type="text"
                  required
                  value={editingProd.title}
                  onChange={(e) => setEditingProd({ ...editingProd, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Género</label>
                <input
                  type="text"
                  required
                  value={editingProd.genre}
                  onChange={(e) => setEditingProd({ ...editingProd, genre: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Resolución</label>
                <select
                  value={editingProd.resolution}
                  onChange={(e) =>
                    setEditingProd({
                      ...editingProd,
                      resolution: e.target.value as CreativeProduction['resolution'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
                >
                  <option value="5K">5K High HD</option>
                  <option value="4K">4K Ultra HD</option>
                  <option value="1080p">Full HD 1080p</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">BPM</label>
                <input
                  type="number"
                  min={60}
                  max={200}
                  value={editingProd.bpm}
                  onChange={(e) =>
                    setEditingProd({ ...editingProd, bpm: Number(e.target.value) || 105 })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Logline</label>
              <input
                type="text"
                required
                value={editingProd.logline}
                onChange={(e) => setEditingProd({ ...editingProd, logline: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Sinopsis</label>
              <textarea
                rows={3}
                value={editingProd.synopsis}
                onChange={(e) => setEditingProd({ ...editingProd, synopsis: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProd(null)}
                className="px-4 py-2 rounded-lg text-xs text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                {savingEdit ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
