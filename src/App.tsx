import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Radio,
  Music,
  ListMusic,
  Globe,
  Sliders,
  Upload,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Menu,
  X,
  Sparkles,
  Clapperboard,
  Film,
  LogIn,
  LogOut,
  Cpu,
  Smartphone,
  ShieldCheck,
  Rocket,
  Award,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AiGeneratedSong,
  CreationEngineMode,
  CreativeProduction,
  DrumStyle,
  LicenseTier,
  NavSection,
  Playlist,
  RadioStream,
  RecentPlayEntry,
  SelfHealRepairEvent,
  ServerWatchdogReport,
  StationConfig,
  StreamlitBridgeState,
  SystemSubsystemCheck,
  Track,
} from './types/radio';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  syncUserProfile,
} from './firebase';
import {
  createUserProduction,
  deleteUserProduction,
  ProductionUpdateFields,
  signProductionContract,
  subscribePublicCatalog,
  subscribeUserProductions,
  togglePublicCatalogStatus,
  unlockProductionWithOrder,
  updateUserProductionMetadata,
} from './utils/firestoreProductions';
import {
  DEFAULT_CONFIG,
  DEFAULT_STREAMS,
  deleteAiSongFromDb,
  deleteTrackFromDb,
  isSeeded,
  loadAllAiSongs,
  loadAllTracks,
  loadConfig,
  loadPlaylists,
  loadRecentHistory,
  loadStreams,
  markSeeded,
  saveAiSong,
  saveConfig,
  savePlaylists,
  saveRecentHistory,
  saveStreams,
  saveTrack,
  saveTracksBatch,
} from './utils/storage';
import { createStarterStudioTracks } from './utils/audioSynth';
import { formatTime, parseAudioFile } from './utils/id3Parser';
import { useRadioEngine } from './audio/useRadioEngine';
import { useBandBEngine } from './audio/useBandBEngine';
import { CoverArtwork } from './components/CoverArtwork';
import { StudioConsoleView } from './components/StudioConsoleView';
import { AiMusicStudioView } from './components/AiMusicStudioView';
import { CreativeStudioView } from './components/CreativeStudioView';
import { CinemaVaultView } from './components/CinemaVaultView';
import { MasterControlAndStreamlitView } from './components/MasterControlAndStreamlitView';
import { PublicDevicePlayerView } from './components/PublicDevicePlayerView';
import { MusicLibraryView } from './components/MusicLibraryView';
import { PlaylistsView } from './components/PlaylistsView';
import { StreamsView } from './components/StreamsView';
import { EqualizerSettingsView } from './components/EqualizerSettingsView';
import { YouTubePlaylistPremiereModal } from './components/YouTubePlaylistPremiereModal';
import { SelfHealMonitorView } from './components/SelfHealMonitorView';
import { EnterpriseDevOpsView } from './components/EnterpriseDevOpsView';
import { BasaEstrenoView } from './components/BasaEstrenoView';
import { runAutonomousSystemAudit } from './utils/selfHealEngine';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'studio', label: 'Estudio en Vivo', icon: Radio },
  { id: 'ai-studio', label: 'IA Musical Autónoma', icon: Sparkles },
  { id: 'creative-studio', label: 'Crear Espacio', icon: Clapperboard },
  { id: 'basa-estreno', label: 'BASA-Estreno 5K', icon: Award },
  { id: 'cinema-vault', label: 'Cine y Series 5K HD', icon: Film },
  { id: 'master-control', label: 'Control Master & Streamlit', icon: Cpu },
  { id: 'self-heal', label: 'Auto-Reparación IA 5s', icon: ShieldCheck },
  { id: 'enterprise-dev', label: 'Suite DevOps & Nube', icon: Rocket },
  { id: 'library', label: 'Mi Música', icon: Music },
  { id: 'playlists', label: 'Programas y Listas', icon: ListMusic },
  { id: 'streams', label: 'Emisoras Online', icon: Globe },
  { id: 'equalizer', label: 'Ecualizador y Ajustes', icon: Sliders },
];

export default function App() {
  const [activeView, setActiveView] = useState<NavSection>('studio');
  const [creativeEngineMode, setCreativeEngineMode] = useState<CreationEngineMode>('song');
  const [creativePromptSeed, setCreativePromptSeed] = useState<{ text: string; key: number } | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [aiSongs, setAiSongs] = useState<AiGeneratedSong[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [streams, setStreams] = useState<RadioStream[]>(DEFAULT_STREAMS);
  const [config, setConfig] = useState<StationConfig>(DEFAULT_CONFIG);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadSummary, setUploadSummary] = useState<{
    processed: number;
    total: number;
    lastAdded?: string;
  } | null>(null);
  const [globalDragActive, setGlobalDragActive] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [userProductions, setUserProductions] = useState<CreativeProduction[]>([]);
  const [publicCatalog, setPublicCatalog] = useState<CreativeProduction[]>([]);
  const [recentHistory, setRecentHistory] = useState<RecentPlayEntry[]>([]);
  const [youtubeExportTarget, setYoutubeExportTarget] = useState<{
    listName: string;
    tracks: Track[];
  } | null>(null);
  const [deviceMode, setDeviceMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('listen') === '1';
  });
  const [streamlitStatus, setStreamlitStatus] = useState<StreamlitBridgeState>({
    connected: false,
    streamlitAppUrl: 'https://basa76-audio-video-ai-studio.streamlit.app/',
    lastHeartbeatMs: null,
    autoSyncEnabled: true,
  });

  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  // Autonomous 5-Second Self-Healing & Watchdog State
  const [autoMonitorEnabled, setAutoMonitorEnabled] = useState(true);
  const [secondsToNextScan, setSecondsToNextScan] = useState(5);
  const [isScanningHealth, setIsScanningHealth] = useState(false);
  const [lastScanAtMs, setLastScanAtMs] = useState<number | null>(null);
  const [serverLatencyMs, setServerLatencyMs] = useState<number | null>(null);
  const [serverWatchdogReport, setServerWatchdogReport] = useState<ServerWatchdogReport | null>(null);
  const [healthSubsystems, setHealthSubsystems] = useState<SystemSubsystemCheck[]>([]);
  const [detectedIssueSummaries, setDetectedIssueSummaries] = useState<string[]>([]);
  const [repairHistory, setRepairHistory] = useState<SelfHealRepairEvent[]>([]);

  const globalFileInputRef = useRef<HTMLInputElement | null>(null);
  const prevVolumeRef = useRef(0.85);
  const repairedProdIdsRef = useRef<Set<string>>(new Set());
  const isScanningRef = useRef(false);

  // Firebase Auth & strictly user-segregated Firestore listeners
  useEffect(() => {
    let unsubUserProds: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (unsubUserProds) {
        unsubUserProds();
        unsubUserProds = null;
      }
      if (currentUser && currentUser.emailVerified) {
        syncUserProfile(currentUser).catch(() => {});
        unsubUserProds = subscribeUserProductions(currentUser.uid, (items) => {
          setUserProductions(items);
        });
      } else {
        setUserProductions([]);
      }
    });

    const unsubPublic = subscribePublicCatalog((items) => {
      setPublicCatalog(items);
    });

    return () => {
      unsubAuth();
      unsubPublic();
      if (unsubUserProds) unsubUserProds();
    };
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setUserProductions([]);
  }, []);

  const handleCreateProduction = useCallback(
    async (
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
    ) => {
      if (!user) throw new Error('Inicia sesión para guardar en tu histórico personal.');
      await createUserProduction(user, draft);
    },
    [user]
  );

  const handleSignContract = useCallback(
    async (
      production: CreativeProduction,
      signerName: string,
      docId: string,
      hash: string
    ) => {
      if (!user) throw new Error('Inicia sesión para firmar el contrato.');
      await signProductionContract(user.uid, production, signerName, docId, hash);
    },
    [user]
  );

  const handleUnlockPayment = useCallback(
    async (
      production: CreativeProduction,
      tier: Exclude<LicenseTier, 'none'>,
      amountUsd: number,
      paymentMethodLabel: string
    ) => {
      if (!user) throw new Error('Inicia sesión para liquidar la licencia.');
      await unlockProductionWithOrder(user.uid, production, tier, amountUsd, paymentMethodLabel);
    },
    [user]
  );

  const handleTogglePublicCatalog = useCallback(
    async (production: CreativeProduction, makePublic: boolean) => {
      if (!user) return;
      await togglePublicCatalogStatus(user.uid, production, makePublic);
    },
    [user]
  );

  const handleDeleteProduction = useCallback(
    async (productionId: string) => {
      if (!user) return;
      await deleteUserProduction(user.uid, productionId);
    },
    [user]
  );

  const handleUpdateProductionMetadata = useCallback(
    async (production: CreativeProduction, updates: ProductionUpdateFields) => {
      if (!user) return;
      await updateUserProductionMetadata(user.uid, production, updates);
    },
    [user]
  );

  // Live broadcast clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Load persisted IndexedDB data on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedConfig, loadedPlaylists, loadedStreams, loadedAiSongs, loadedHistory, seeded] =
        await Promise.all([
          loadConfig(),
          loadPlaylists(),
          loadStreams(),
          loadAllAiSongs(),
          loadRecentHistory(),
          isSeeded(),
        ]);

      let loadedTracks = await loadAllTracks();
      if (!seeded && loadedTracks.length === 0) {
        const starters = createStarterStudioTracks();
        await saveTracksBatch(starters);
        await markSeeded();
        loadedTracks = starters;
      }

      if (!mounted) return;
      setConfig(loadedConfig);
      setPlaylists(loadedPlaylists);
      setStreams(loadedStreams);
      setAiSongs(loadedAiSongs);
      setRecentHistory(loadedHistory);
      setTracks(loadedTracks);
      setQueueIds(loadedTracks.filter((t) => !t.isJingle).map((t) => t.id));
      setIsLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleIncrementPlayCount = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t;
        const updated = { ...t, playCount: t.playCount + 1 };
        saveTrack(updated).catch(() => {});
        return updated;
      })
    );
    setRecentHistory((prev) => {
      const next: RecentPlayEntry[] = [
        { trackId, playedAt: Date.now() },
        ...prev.filter((entry) => entry.trackId !== trackId),
      ].slice(0, 20);
      saveRecentHistory(next).catch(() => {});
      return next;
    });
  }, []);

  const handleClearRecentHistory = useCallback(() => {
    setRecentHistory([]);
    saveRecentHistory([]).catch(() => {});
  }, []);

  const {
    playback,
    analyserNode,
    micMonitorEnabled,
    setMicMonitorEnabled,
    playTrack,
    playStream,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    triggerJingle,
    toggleMic,
  } = useRadioEngine({
    tracks,
    queueIds,
    config,
    onIncrementPlayCount: handleIncrementPlayCount,
  });

  const allProductionsMerged = useMemo(() => {
    const map = new Map<string, CreativeProduction>();
    for (const p of userProductions) map.set(p.id, p);
    for (const p of publicCatalog) {
      if (!map.has(p.id)) map.set(p.id, p);
    }
    return Array.from(map.values());
  }, [userProductions, publicCatalog]);

  const {
    bandB,
    playNextRandom: playBandBNextRandom,
    togglePlayPause: toggleBandBPlayPause,
    setVolume: setBandBVolume,
    toggleMute: toggleBandBMute,
    setPoolFilter: setBandBPoolFilter,
    playSpecificItem: playBandBSpecificItem,
  } = useBandBEngine({
    tracks,
    aiSongs,
    productions: allProductionsMerged,
  });

  // Derived objects
  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === playback.currentTrackId) || null,
    [tracks, playback.currentTrackId]
  );

  const currentStream = useMemo(
    () => streams.find((s) => s.id === playback.currentStreamId) || null,
    [streams, playback.currentStreamId]
  );

  const queueTracks = useMemo(() => {
    const map = new Map(tracks.map((t) => [t.id, t]));
    return queueIds.map((id) => map.get(id)).filter((t): t is Track => Boolean(t));
  }, [tracks, queueIds]);

  const recentHistoryResolved = useMemo(() => {
    const map = new Map(tracks.map((t) => [t.id, t]));
    return recentHistory
      .map((entry) => {
        const track = map.get(entry.trackId);
        return track ? { track, playedAt: entry.playedAt } : null;
      })
      .filter((item): item is { track: Track; playedAt: number } => Boolean(item))
      .slice(0, 20);
  }, [tracks, recentHistory]);

  const jingles = useMemo(() => tracks.filter((t) => t.isJingle), [tracks]);

  const syncStateToServer = useCallback(async () => {
    try {
      const playlistSummary = [
        ...tracks.slice(0, 40).map((t) => ({
          id: t.id,
          titulo: t.title,
          artista: t.artist,
          genero: t.genre,
          banda: 'A',
        })),
        ...allProductionsMerged.slice(0, 20).map((p) => ({
          id: p.id,
          titulo: p.title,
          artista: p.studioStyle,
          genero: `${p.format.toUpperCase()} · ${p.genre}`,
          banda: 'B',
        })),
      ];

      const resp = await fetch('/api/radio/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stationName: config.stationName,
          streamlitAppUrl: streamlitStatus.streamlitAppUrl,
          bandA: {
            isPlaying: playback.isPlaying,
            title:
              playback.mode === 'stream' && currentStream
                ? currentStream.name
                : currentTrack?.title || 'En espera',
            artist:
              playback.mode === 'stream' && currentStream
                ? currentStream.genre
                : currentTrack?.artist || config.stationName,
            genre:
              playback.mode === 'stream' && currentStream
                ? currentStream.genre
                : currentTrack?.genre || 'Radio',
          },
          bandB: {
            isPlaying: bandB.isPlaying,
            title: bandB.currentItem?.title || 'Archivo Aleatorio',
            artist: bandB.currentItem?.subtitle || 'Temas y Películas Guardadas',
            genre: bandB.currentItem?.genre || 'Mix Aleatorio',
            filter: bandB.poolFilter,
          },
          playlist: playlistSummary,
        }),
      });
      if (resp.ok) {
        setStreamlitStatus((prev) => ({
          ...prev,
          connected: true,
          lastHeartbeatMs: Date.now(),
        }));
      }
    } catch {
      // ignore transient network glitches
    }
  }, [
    allProductionsMerged,
    bandB.currentItem,
    bandB.isPlaying,
    bandB.poolCount,
    bandB.poolFilter,
    config.frequencyLabel,
    config.stationName,
    currentStream,
    currentTrack,
    playback.isPlaying,
    playback.mode,
    streamlitStatus.streamlitAppUrl,
    tracks,
  ]);

  useEffect(() => {
    if (!isLoaded || !streamlitStatus.autoSyncEnabled) return;
    syncStateToServer();
    const id = window.setInterval(() => {
      syncStateToServer();
    }, 5000);
    return () => window.clearInterval(id);
  }, [isLoaded, streamlitStatus.autoSyncEnabled, syncStateToServer]);

  // Config updater
  const updateConfig = useCallback((partial: Partial<StationConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      saveConfig(next).catch(() => {});
      return next;
    });
  }, []);

  // Latest state ref for zero-jitter 5s autonomous watchdog
  const auditStateRef = useRef({
    config,
    tracks,
    aiSongs,
    playlists,
    queueIds,
    streams,
    userProductions,
    user,
  });
  auditStateRef.current = {
    config,
    tracks,
    aiSongs,
    playlists,
    queueIds,
    streams,
    userProductions,
    user,
  };

  const runSelfHealScan = useCallback(async () => {
    if (isScanningRef.current) return;
    isScanningRef.current = true;
    setIsScanningHealth(true);

    try {
      const snap = auditStateRef.current;
      const outcome = await runAutonomousSystemAudit({
        config: snap.config,
        tracks: snap.tracks,
        aiSongs: snap.aiSongs,
        playlists: snap.playlists,
        queueIds: snap.queueIds,
        streams: snap.streams,
        userProductions: snap.userProductions,
        repairedProdIds: repairedProdIdsRef.current,
      });

      setHealthSubsystems(outcome.subsystems);
      setServerWatchdogReport(outcome.serverReport);
      setServerLatencyMs(outcome.serverLatencyMs);
      setDetectedIssueSummaries(outcome.detectedIssueSummaries);
      setLastScanAtMs(Date.now());

      if (outcome.configPatch) {
        updateConfig(outcome.configPatch);
      }

      if (outcome.repairedTracks.length > 0) {
        await saveTracksBatch(outcome.repairedTracks).catch(() => {});
        const map = new Map(outcome.repairedTracks.map((t) => [t.id, t]));
        setTracks((prev) => prev.map((t) => map.get(t.id) || t));
      }

      if (outcome.repairedAiSongs.length > 0) {
        await Promise.all(outcome.repairedAiSongs.map((s) => saveAiSong(s).catch(() => {})));
        const map = new Map(outcome.repairedAiSongs.map((s) => [s.id, s]));
        setAiSongs((prev) => prev.map((s) => map.get(s.id) || s));
      }

      if (outcome.repairedQueueIds) {
        setQueueIds(outcome.repairedQueueIds);
      }

      if (outcome.repairedPlaylists) {
        setPlaylists(outcome.repairedPlaylists);
        savePlaylists(outcome.repairedPlaylists).catch(() => {});
      }

      if (outcome.firestoreRepairs.length > 0 && snap.user) {
        for (const fix of outcome.firestoreRepairs) {
          updateUserProductionMetadata(snap.user.uid, fix.production, fix.updates).catch(() => {});
        }
      }

      if (outcome.events.length > 0) {
        setRepairHistory((prev) => [...outcome.events, ...prev].slice(0, 50));
      }
    } finally {
      isScanningRef.current = false;
      setIsScanningHealth(false);
    }
  }, [updateConfig]);

  // Autonomous 5-Second Self-Healing Loop (never interrupts active playback)
  useEffect(() => {
    if (!isLoaded) return;
    runSelfHealScan();
  }, [isLoaded, runSelfHealScan]);

  useEffect(() => {
    if (!isLoaded || !autoMonitorEnabled) return;
    let remaining = 5;
    setSecondsToNextScan(remaining);
    const id = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        remaining = 5;
        setSecondsToNextScan(5);
        void runSelfHealScan();
      } else {
        setSecondsToNextScan(remaining);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isLoaded, autoMonitorEnabled, runSelfHealScan]);

  const handleLogAiRepairEvent = useCallback(
    (event: Omit<SelfHealRepairEvent, 'id' | 'timestamp'>) => {
      setRepairHistory((prev) =>
        [
          {
            ...event,
            id: `ev-manual-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            timestamp: Date.now(),
          },
          ...prev,
        ].slice(0, 50)
      );
    },
    []
  );

  // Handle multi-file music upload
  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (f) =>
          f.type.startsWith('audio/') ||
          /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(f.name)
      );
      if (files.length === 0) return;

      setIsUploading(true);
      setUploadSummary({ processed: 0, total: files.length });

      const createdTracks: Track[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const meta = await parseAudioFile(file);
        const newTrack: Track = {
          id: `track-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: meta.title,
          artist: meta.artist,
          album: meta.album,
          genre: meta.genre,
          duration: meta.duration,
          fileSize: file.size,
          mimeType: file.type || 'audio/mpeg',
          fileName: file.name,
          coverUrl: meta.coverUrl,
          isFavorite: false,
          isJingle: false,
          isStarter: false,
          playCount: 0,
          addedAt: Date.now() + i,
          audioBlob: file,
        };
        createdTracks.push(newTrack);
        setUploadSummary({
          processed: i + 1,
          total: files.length,
          lastAdded: `${createdTracks.length} ${createdTracks.length === 1 ? 'pista cargada' : 'pistas cargadas'}`,
        });
      }

      await saveTracksBatch(createdTracks);

      setTracks((prev) => [...createdTracks.reverse(), ...prev]);
      setQueueIds((prev) => [...createdTracks.map((t) => t.id), ...prev]);
      setIsUploading(false);

      // Auto-start first uploaded song if studio wasn't playing anything yet
      if (!playback.isPlaying && createdTracks.length > 0 && !playback.currentTrackId) {
        playTrack(createdTracks[0].id, false);
      }
    },
    [playTrack, playback.currentTrackId, playback.isPlaying]
  );

  // Track actions
  const handleToggleFavorite = useCallback((id: string) => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const updated = { ...t, isFavorite: !t.isFavorite };
        saveTrack(updated).catch(() => {});
        return updated;
      })
    );
  }, []);

  const handleToggleJingle = useCallback((id: string) => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const updated = { ...t, isJingle: !t.isJingle };
        saveTrack(updated).catch(() => {});
        return updated;
      })
    );
  }, []);

  const handleUpdateTrack = useCallback((updated: Track) => {
    setTracks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    saveTrack(updated).catch(() => {});
  }, []);

  const handleDeleteTrack = useCallback((id: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== id));
    setQueueIds((prev) => prev.filter((qid) => qid !== id));
    deleteTrackFromDb(id).catch(() => {});
  }, []);

  // Queue manipulation
  const handleAddToQueue = useCallback((id: string) => {
    setQueueIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const handleAddAllToQueue = useCallback((ids: string[]) => {
    setQueueIds((prev) => {
      const set = new Set(prev);
      const merged = [...prev];
      for (const id of ids) {
        if (!set.has(id)) {
          set.add(id);
          merged.push(id);
        }
      }
      return merged;
    });
  }, []);

  const handlePlayFromLibrary = useCallback(
    (id: string) => {
      setQueueIds((prev) => (prev.includes(id) ? prev : [id, ...prev]));
      playTrack(id, false);
    },
    [playTrack]
  );

  const handleMoveQueueItem = useCallback((index: number, direction: -1 | 1) => {
    setQueueIds((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  }, []);

  const handleRemoveQueueItem = useCallback((id: string) => {
    setQueueIds((prev) => prev.filter((item) => item !== id));
  }, []);

  // Playlist actions
  const handleCreatePlaylist = useCallback((name: string, description: string) => {
    const newPl: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      description,
      trackIds: [],
      createdAt: Date.now(),
    };
    setPlaylists((prev) => {
      const next = [newPl, ...prev];
      savePlaylists(next).catch(() => {});
      return next;
    });
  }, []);

  const handleDeletePlaylist = useCallback((id: string) => {
    setPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== id);
      savePlaylists(next).catch(() => {});
      return next;
    });
  }, []);

  const handleToggleTrackInPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) => {
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.trackIds.includes(trackId);
        return {
          ...pl,
          trackIds: exists
            ? pl.trackIds.filter((id) => id !== trackId)
            : [...pl.trackIds, trackId],
        };
      });
      savePlaylists(next).catch(() => {});
      return next;
    });
  }, []);

  const handleBroadcastPlaylist = useCallback(
    (playlist: Playlist) => {
      const validIds = playlist.trackIds.filter((id) => tracks.some((t) => t.id === id));
      if (validIds.length === 0) return;
      setQueueIds(validIds);
      playTrack(validIds[0], false);
      setActiveView('studio');
    },
    [playTrack, tracks]
  );

  const handleExportYouTubePlaylist = useCallback(
    (playlist: Playlist) => {
      const map = new Map(tracks.map((t) => [t.id, t]));
      const listTracks = playlist.trackIds
        .map((id) => map.get(id))
        .filter((t): t is Track => Boolean(t));
      if (listTracks.length === 0) return;
      setYoutubeExportTarget({
        listName: playlist.name,
        tracks: listTracks,
      });
    },
    [tracks]
  );

  // Streams actions
  const handleAddCustomStream = useCallback((stream: Omit<RadioStream, 'id' | 'isCustom'>) => {
    const newStream: RadioStream = {
      ...stream,
      id: `stream-custom-${Date.now()}`,
      isCustom: true,
    };
    setStreams((prev) => {
      const next = [newStream, ...prev];
      saveStreams(next).catch(() => {});
      return next;
    });
  }, []);

  const handleDeleteStream = useCallback((id: string) => {
    setStreams((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveStreams(next).catch(() => {});
      return next;
    });
  }, []);

  // AI Song persistence & radio publishing
  const handleSaveAiSong = useCallback(async (song: AiGeneratedSong) => {
    await saveAiSong(song);
    setAiSongs((prev) => {
      const exists = prev.some((s) => s.id === song.id);
      if (exists) {
        return prev.map((s) => (s.id === song.id ? song : s));
      }
      return [song, ...prev];
    });
  }, []);

  const handleDeleteAiSong = useCallback(async (id: string) => {
    await deleteAiSongFromDb(id);
    setAiSongs((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handlePublishAiSongToRadio = useCallback(
    async (song: AiGeneratedSong, playImmediately = false) => {
      const trackId = song.publishedTrackId || `ai-track-${song.id}`;
      const radioTrack: Track = {
        id: trackId,
        title: song.title,
        artist: song.artist,
        album: 'BASA Radio IA Autónoma',
        genre: song.genre,
        duration: song.duration,
        fileSize: song.fileSize,
        mimeType: 'audio/wav',
        fileName: `${song.title}.wav`,
        coverUrl: song.coverUrl,
        isFavorite: false,
        isJingle: false,
        isStarter: false,
        isAiGenerated: true,
        lyrics: song.lyrics,
        playCount: 0,
        addedAt: Date.now(),
        audioBlob: song.audioBlob,
      };

      await saveTrack(radioTrack);
      setTracks((prev) => {
        const exists = prev.some((t) => t.id === trackId);
        return exists ? prev.map((t) => (t.id === trackId ? radioTrack : t)) : [radioTrack, ...prev];
      });
      setQueueIds((prev) => (prev.includes(trackId) ? prev : [trackId, ...prev]));

      if (song.publishedTrackId !== trackId) {
        const updatedSong = { ...song, publishedTrackId: trackId };
        await saveAiSong(updatedSong);
        setAiSongs((prev) => prev.map((s) => (s.id === song.id ? updatedSong : s)));
      }

      if (playImmediately) {
        // Ensure tracksRef in engine sees the newly published track on next tick
        window.setTimeout(() => {
          playTrack(trackId, false);
        }, 60);
      }
    },
    [playTrack]
  );

  const handleSaveAudioTrack = useCallback(
    async (
      audio: {
        title: string;
        artist: string;
        genre: string;
        duration: number;
        lyrics?: string;
        audioBlob: Blob;
      },
      playImmediately = false
    ) => {
      const trackId = `audio-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const audioTrack: Track = {
        id: trackId,
        title: audio.title,
        artist: audio.artist,
        album: 'BASA Voz & Podcast IA',
        genre: audio.genre,
        duration: audio.duration,
        fileSize: audio.audioBlob.size,
        mimeType: 'audio/wav',
        fileName: `${audio.title}.wav`,
        coverUrl: '/src/assets/images/basa_station_cover_1795431407775.jpg',
        isFavorite: false,
        isJingle: false,
        isStarter: false,
        isAiGenerated: true,
        lyrics: audio.lyrics,
        playCount: 0,
        addedAt: Date.now(),
        audioBlob: audio.audioBlob,
      };
      await saveTrack(audioTrack);
      setTracks((prev) => [audioTrack, ...prev]);
      setQueueIds((prev) => [trackId, ...prev]);
      if (playImmediately) {
        window.setTimeout(() => {
          playTrack(trackId, false);
        }, 60);
      }
    },
    [playTrack]
  );

  const handleOpenCreateMode = useCallback((mode: CreationEngineMode) => {
    setCreativeEngineMode(mode);
    setActiveView('creative-studio');
    setMobileNavOpen(false);
  }, []);

  const handleOpenCinemaIdea = useCallback((format: 'music' | 'video' | 'series' | 'movie', promptInput: string) => {
    setCreativeEngineMode(format);
    setCreativePromptSeed({ text: promptInput, key: Date.now() });
    setActiveView('creative-studio');
    setMobileNavOpen(false);
  }, []);

  // Global window drag-and-drop for effortless music upload from anywhere
  const handleWindowDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      setGlobalDragActive(true);
    }
  };

  const handleWindowDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setGlobalDragActive(false);
    }
  };

  const handleWindowDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setGlobalDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFilesSelected(e.dataTransfer.files);
    }
  };

  const toggleMute = () => {
    if (config.masterVolume > 0) {
      prevVolumeRef.current = config.masterVolume;
      updateConfig({ masterVolume: 0 });
    } else {
      updateConfig({ masterVolume: prevVolumeRef.current || 0.85 });
    }
  };

  const activeNavItem = NAV_ITEMS.find((n) => n.id === activeView)!;
  const barTitle =
    playback.mode === 'stream' && currentStream
      ? currentStream.name
      : currentTrack?.title || config.stationName;
  const barSubtitle =
    playback.mode === 'stream' && currentStream
      ? `${currentStream.genre} · En Directo`
      : currentTrack
      ? currentTrack.artist
      : 'Listo para emitir';

  if (deviceMode) {
    return (
      <PublicDevicePlayerView
        config={config}
        playback={playback}
        bandB={bandB}
        currentTrack={currentTrack}
        currentStream={currentStream}
        publicCatalog={publicCatalog}
        onToggleBandAPlay={togglePlayPause}
        onBandANext={() => playNext(false)}
        onBandAPrev={playPrevious}
        onSetMasterVolume={(v) => updateConfig({ masterVolume: v })}
        onToggleBandBPlay={toggleBandBPlayPause}
        onBandBNextRandom={playBandBNextRandom}
        onSetBandBVolume={setBandBVolume}
        onToggleBandBMute={toggleBandBMute}
        onSetBandBFilter={setBandBPoolFilter}
        onExitDeviceMode={() => setDeviceMode(false)}
      />
    );
  }

  return (
    <div
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
      className="min-h-screen bg-[#0B0E14] text-[#F4F6F9] flex flex-col lg:flex-row"
    >
      {/* Hidden global file input */}
      <input
        ref={globalFileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.webm"
        onChange={async (e) => {
          if (e.target.files && e.target.files.length > 0) {
            await handleFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      {/* Global Drag-Drop Overlay */}
      {globalDragActive && (
        <div className="fixed inset-0 z-50 bg-[#0B0E14]/90 border-2 border-dashed border-rose-500 flex flex-col items-center justify-center p-6 pointer-events-none">
          <Upload className="w-12 h-12 text-rose-400 mb-3" />
          <p className="text-xl font-semibold text-white">Suelta tus archivos de música aquí</p>
          <p className="text-sm text-slate-400 mt-1">
            MP3, WAV, FLAC, OGG o M4A se añadirán inmediatamente a {config.stationName}
          </p>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
        />
      )}

      {/* Left Broadcast Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[260px] bg-[#0F131C] border-r border-white/8 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <CoverArtwork
                src="/src/assets/images/basa_station_cover_1795431407775.jpg"
                alt={config.stationName}
                size="sm"
                className="w-9 h-9 rounded-lg border border-white/10 shrink-0"
              />
              <span className="font-display text-lg font-bold tracking-tight text-white truncate">
                {config.stationName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-white/8 space-y-3">
          {user ? (
            <div className="rounded-lg bg-[#0B0E14] border border-white/8 p-3 space-y-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {user.displayName || 'Creador BASA'}
                </p>
                <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-white/6 hover:bg-white/10 text-[11px] text-slate-300 hover:text-white cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={authLoading}
                onClick={handleSignIn}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/30 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Registrarse / Entrar</span>
              </button>
              {authError && (
                <p className="text-[11px] text-rose-400 leading-tight">{authError}</p>
              )}
            </div>
          )}

          <div className="space-y-1">
            <p className="text-xs text-slate-400 truncate">{config.slogan}</p>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">{config.frequencyLabel}</span>
              <span className="font-mono text-slate-300">{tracks.length} pistas</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDeviceMode(true)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-xs font-semibold text-rose-200 transition-colors cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            <span>Modo Auto IA / TV / Móvil</span>
          </button>

          <button
            type="button"
            onClick={() => globalFileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Cargar Música</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area + Bottom Transport */}
      <div className="flex-1 flex flex-col min-w-0 pb-24">
        {/* Top Bar Contract: Breadcrumb on left — Clock & 1 primary CTA on right */}
        <header className="h-16 px-4 sm:px-8 border-b border-white/8 bg-[#0B0E14]/95 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/8 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 whitespace-nowrap hidden sm:inline">
                {config.stationName}
              </span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-white truncate whitespace-nowrap">
                {activeNavItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-6 shrink-0">
            <div className="hidden md:flex items-center gap-3 text-xs text-slate-400">
              <span className={playback.isPlaying ? 'text-rose-400 font-medium' : 'text-slate-500'}>
                {playback.isPlaying ? 'En Emisión' : 'En Espera'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-200">{clockText}</span>
            </div>

            <button
              type="button"
              onClick={() => globalFileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir Música</span>
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1320px] w-full mx-auto">
          {!isLoaded ? (
            <div className="space-y-4">
              <div className="h-64 rounded-xl bg-[#121722] border border-white/8 animate-pulse" />
              <div className="h-44 rounded-xl bg-[#121722] border border-white/8 animate-pulse" />
            </div>
          ) : (
            <>
              {activeView === 'studio' && (
                <StudioConsoleView
                  config={config}
                  playback={playback}
                  bandB={bandB}
                  analyser={analyserNode}
                  currentTrack={currentTrack}
                  currentStream={currentStream}
                  queueTracks={queueTracks}
                  queueIds={queueIds}
                  recentHistory={recentHistoryResolved}
                  jingles={jingles}
                  micMonitorEnabled={micMonitorEnabled}
                  onToggleMicMonitor={() => setMicMonitorEnabled((v) => !v)}
                  onToggleMic={toggleMic}
                  onTogglePlayPause={togglePlayPause}
                  onNext={() => playNext(false)}
                  onPrev={playPrevious}
                  onSeek={seekTo}
                  onPlayTrack={(id) => playTrack(id, false)}
                  onAddToQueue={handleAddToQueue}
                  onClearRecentHistory={handleClearRecentHistory}
                  onOpenYouTubeExport={() =>
                    setYoutubeExportTarget({
                      listName: `Cola en Vivo · ${config.stationName}`,
                      tracks: queueTracks,
                    })
                  }
                  onTriggerJingle={triggerJingle}
                  onToggleAutoDj={() => updateConfig({ autoDjEnabled: !config.autoDjEnabled })}
                  onToggleShuffle={() => updateConfig({ shuffleEnabled: !config.shuffleEnabled })}
                  onCycleRepeat={() =>
                    updateConfig({
                      repeatMode:
                        config.repeatMode === 'all'
                          ? 'one'
                          : config.repeatMode === 'one'
                          ? 'off'
                          : 'all',
                    })
                  }
                  onMoveQueueItem={handleMoveQueueItem}
                  onRemoveQueueItem={handleRemoveQueueItem}
                  onOpenUpload={() => setActiveView('library')}
                  onBandBTogglePlay={toggleBandBPlayPause}
                  onBandBNextRandom={playBandBNextRandom}
                  onBandBSetVolume={setBandBVolume}
                  onBandBToggleMute={toggleBandBMute}
                  onBandBSetFilter={setBandBPoolFilter}
                  onOpenMasterControl={() => setActiveView('master-control')}
                  onOpenDeviceMode={() => setDeviceMode(true)}
                  onOpenCreateMode={handleOpenCreateMode}
                />
              )}

              {activeView === 'ai-studio' && (
                <AiMusicStudioView
                  aiSongs={aiSongs}
                  currentPlayingTrackId={playback.mode === 'track' ? playback.currentTrackId : null}
                  isPlaying={playback.isPlaying}
                  onSaveAiSong={handleSaveAiSong}
                  onDeleteAiSong={handleDeleteAiSong}
                  onPublishToRadio={handlePublishAiSongToRadio}
                />
              )}

              {activeView === 'creative-studio' && (
                <CreativeStudioView
                  user={user}
                  authLoading={authLoading}
                  userProductions={userProductions}
                  initialMode={creativeEngineMode}
                  initialPromptSeed={creativePromptSeed}
                  onSignIn={handleSignIn}
                  onCreateProduction={handleCreateProduction}
                  onUpdateProduction={handleUpdateProductionMetadata}
                  onDeleteProduction={handleDeleteProduction}
                  onSignContract={handleSignContract}
                  onUnlockPayment={handleUnlockPayment}
                  onTogglePublic={handleTogglePublicCatalog}
                  onSaveAiSong={handleSaveAiSong}
                  onPublishToRadio={handlePublishAiSongToRadio}
                  onSaveAudioTrack={handleSaveAudioTrack}
                  onOpenCinemaVault={() => setActiveView('cinema-vault')}
                />
              )}

              {activeView === 'cinema-vault' && (
                <CinemaVaultView
                  user={user}
                  userProductions={userProductions}
                  publicCatalog={publicCatalog}
                  onSignIn={handleSignIn}
                  onOpenCreativeStudio={() => setActiveView('creative-studio')}
                  onCreateProduction={handleCreateProduction}
                  onUpdateProduction={handleUpdateProductionMetadata}
                  onSignContract={handleSignContract}
                  onUnlockPayment={handleUnlockPayment}
                  onTogglePublic={handleTogglePublicCatalog}
                  onDeleteProduction={handleDeleteProduction}
                />
              )}

              {activeView === 'master-control' && (
                <MasterControlAndStreamlitView
                  user={user}
                  tracks={tracks}
                  aiSongs={aiSongs}
                  userProductions={userProductions}
                  publicCatalog={publicCatalog}
                  bandB={bandB}
                  currentTrack={currentTrack}
                  isBandAPlaying={playback.isPlaying}
                  streamlitStatus={streamlitStatus}
                  onUpdateStreamlitUrl={(url) =>
                    setStreamlitStatus((prev) => ({ ...prev, streamlitAppUrl: url }))
                  }
                  onToggleStreamlitAutoSync={() =>
                    setStreamlitStatus((prev) => ({
                      ...prev,
                      autoSyncEnabled: !prev.autoSyncEnabled,
                    }))
                  }
                  onSyncNow={syncStateToServer}
                  onPlayBandA={(id) => playTrack(id, false)}
                  onPlayBandBItem={playBandBSpecificItem}
                  onUpdateTrack={handleUpdateTrack}
                  onDeleteTrack={handleDeleteTrack}
                  onDeleteAiSong={handleDeleteAiSong}
                  onPublishAiSong={handlePublishAiSongToRadio}
                  onUpdateProductionMetadata={handleUpdateProductionMetadata}
                  onTogglePublicCatalog={handleTogglePublicCatalog}
                  onDeleteProduction={handleDeleteProduction}
                  onOpenUpload={() => globalFileInputRef.current?.click()}
                  onNavigateSection={(sec) => setActiveView(sec)}
                />
              )}

              {activeView === 'library' && (
                <MusicLibraryView
                  tracks={tracks}
                  currentTrackId={playback.mode === 'track' ? playback.currentTrackId : null}
                  isPlaying={playback.isPlaying}
                  isUploading={isUploading}
                  uploadSummary={uploadSummary}
                  onFilesSelected={handleFilesSelected}
                  onPlayTrack={handlePlayFromLibrary}
                  onAddToQueue={handleAddToQueue}
                  onAddAllToQueue={handleAddAllToQueue}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleJingle={handleToggleJingle}
                  onUpdateTrack={handleUpdateTrack}
                  onDeleteTrack={handleDeleteTrack}
                />
              )}

              {activeView === 'playlists' && (
                <PlaylistsView
                  playlists={playlists}
                  tracks={tracks}
                  onCreatePlaylist={handleCreatePlaylist}
                  onDeletePlaylist={handleDeletePlaylist}
                  onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
                  onBroadcastPlaylist={handleBroadcastPlaylist}
                  onExportYouTubePlaylist={handleExportYouTubePlaylist}
                />
              )}

              {activeView === 'streams' && (
                <StreamsView
                  streams={streams}
                  activeStreamId={playback.mode === 'stream' ? playback.currentStreamId : null}
                  isStreamPlaying={playback.mode === 'stream' && playback.isPlaying}
                  streamError={playback.streamError}
                  onPlayStream={playStream}
                  onTogglePlayPause={togglePlayPause}
                  onAddCustomStream={handleAddCustomStream}
                  onDeleteStream={handleDeleteStream}
                />
              )}

              {activeView === 'equalizer' && (
                <EqualizerSettingsView
                  config={config}
                  tracks={tracks}
                  onUpdateConfig={updateConfig}
                />
              )}

              {activeView === 'self-heal' && (
                <SelfHealMonitorView
                  autoMonitorEnabled={autoMonitorEnabled}
                  secondsToNextScan={secondsToNextScan}
                  isScanning={isScanningHealth}
                  lastScanAtMs={lastScanAtMs}
                  serverLatencyMs={serverLatencyMs}
                  serverReport={serverWatchdogReport}
                  subsystems={healthSubsystems}
                  detectedIssueSummaries={detectedIssueSummaries}
                  repairHistory={repairHistory}
                  onToggleAutoMonitor={() => setAutoMonitorEnabled((v) => !v)}
                  onRunScanNow={runSelfHealScan}
                  onLogAiEvent={handleLogAiRepairEvent}
                />
              )}

              {activeView === 'enterprise-dev' && (
                <EnterpriseDevOpsView
                  tracks={tracks}
                  aiSongs={aiSongs}
                  playlists={playlists}
                  userProductions={userProductions}
                  stationName={config.stationName}
                  onSaveAiSong={handleSaveAiSong}
                  onPublishToRadio={handlePublishAiSongToRadio}
                  onOpenCinemaIdea={handleOpenCinemaIdea}
                  onNavigateSection={(sec) => setActiveView(sec)}
                />
              )}

              {activeView === 'basa-estreno' && (
                <BasaEstrenoView
                  user={user}
                  userProductions={userProductions}
                  onSignIn={handleSignIn}
                  onCreateProduction={handleCreateProduction}
                  onSaveAiSong={handleSaveAiSong}
                  onPublishToRadio={handlePublishAiSongToRadio}
                  onNavigateSection={(sec) => setActiveView(sec)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {youtubeExportTarget && (
        <YouTubePlaylistPremiereModal
          listName={youtubeExportTarget.listName}
          tracks={youtubeExportTarget.tracks}
          onClose={() => setYoutubeExportTarget(null)}
        />
      )}

      {/* Persistent Compact Bottom Broadcast Player Bar */}
      <footer className="fixed bottom-0 inset-x-0 lg:left-[260px] z-30 h-16 sm:h-[72px] bg-[#0F131C]/95 backdrop-blur-md border-t border-white/10 px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Track Identity */}
        <div className="flex items-center gap-3 min-w-0 flex-1 max-w-[300px]">
          <CoverArtwork
            src={playback.mode === 'track' ? currentTrack?.coverUrl : undefined}
            alt={barTitle}
            size="sm"
            className="w-10 h-10 rounded-md border border-white/10 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-medium text-white truncate">{barTitle}</p>
            <p className="text-[11px] text-slate-400 truncate">{barSubtitle}</p>
          </div>
        </div>

        {/* Center Controls + Progress */}
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={playPrevious}
            disabled={playback.mode === 'stream'}
            aria-label="Anterior"
            className="p-2 rounded-lg text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer hidden sm:inline-flex"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={playback.isPlaying ? 'Pausar' : 'Reproducir'}
            className="w-10 h-10 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            {playback.isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => playNext(false)}
            disabled={playback.mode === 'stream'}
            aria-label="Siguiente"
            className="p-2 rounded-lg text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          {playback.mode === 'track' && (
            <div className="hidden md:flex items-center gap-2.5 w-52 lg:w-64">
              <span className="font-mono text-[11px] text-slate-400 w-10 text-right">
                {formatTime(playback.currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={playback.duration > 0 ? playback.duration : 100}
                step={0.5}
                value={playback.currentTime}
                disabled={playback.duration <= 0}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Progreso"
                className="studio-slider flex-1"
              />
              <span className="font-mono text-[11px] text-slate-400 w-10">
                {formatTime(playback.duration)}
              </span>
            </div>
          )}
        </div>

        {/* Right Volume Control */}
        <div className="hidden sm:flex items-center gap-2.5 w-36 justify-end shrink-0">
          <button
            type="button"
            onClick={toggleMute}
            aria-label="Silenciar"
            className="p-1.5 rounded text-slate-300 hover:text-white cursor-pointer"
          >
            {config.masterVolume === 0 ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={config.masterVolume}
            onChange={(e) => updateConfig({ masterVolume: Number(e.target.value) })}
            aria-label="Volumen maestro"
            className="studio-slider w-24"
          />
        </div>
      </footer>
    </div>
  );
}
