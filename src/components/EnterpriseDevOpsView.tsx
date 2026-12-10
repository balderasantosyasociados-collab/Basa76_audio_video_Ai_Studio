import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Rocket,
  Cloud,
  TrendingUp,
  Download,
  Share2,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  Loader2,
  GitBranch,
  Server,
  HardDrive,
  Database,
  Globe,
  ShieldCheck,
  AlertTriangle,
  Sparkles,
  Music,
  Film,
  Play,
  Radio,
  UploadCloud,
  CheckCircle2,
  Wrench,
} from 'lucide-react';
import {
  AiGeneratedSong,
  CreativeProduction,
  DevInfraStatus,
  EnterpriseTrendPackage,
  NavSection,
  Playlist,
  ProductionFormat,
  Track,
  VaultCatalogEntry,
} from '../types/radio';
import { renderAiSongToWav } from '../utils/aiMusicRenderer';

type DevOpsTab = 'instalador' | 'multinube' | 'tendencias';

interface EnterpriseDevOpsViewProps {
  tracks: Track[];
  aiSongs: AiGeneratedSong[];
  playlists: Playlist[];
  userProductions: CreativeProduction[];
  stationName: string;
  onSaveAiSong: (song: AiGeneratedSong) => Promise<void>;
  onPublishToRadio: (song: AiGeneratedSong, playImmediately?: boolean) => Promise<void>;
  onOpenCinemaIdea: (format: ProductionFormat, promptInput: string) => void;
  onNavigateSection: (sec: NavSection) => void;
}

interface SnapshotSummary {
  checksum: string;
  createdAtMs: number;
  stationName: string;
  counts: {
    tracks: number;
    aiSongs: number;
    playlists: number;
    productions: number;
    programacion: number;
  };
  downloadUrl: string;
  shareUrl: string;
}

function formatDateTime(ts: number | null): string {
  if (!ts) return 'Sin registro aún';
  return new Date(ts).toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const EnterpriseDevOpsView: React.FC<EnterpriseDevOpsViewProps> = ({
  tracks,
  aiSongs,
  playlists,
  userProductions,
  stationName,
  onSaveAiSong,
  onPublishToRadio,
  onOpenCinemaIdea,
  onNavigateSection,
}) => {
  const [activeTab, setActiveTab] = useState<DevOpsTab>('instalador');

  // Infra status & form fields (strictly non-secret configuration only)
  const [infraStatus, setInfraStatus] = useState<DevInfraStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [githubRepo, setGithubRepo] = useState('');
  const [githubBranch, setGithubBranch] = useState('main');
  const [renderServiceName, setRenderServiceName] = useState('basa-radio-ai-studio');
  const [renderServiceUrl, setRenderServiceUrl] = useState('');
  const [streamlitAppUrl, setStreamlitAppUrl] = useState(
    'https://basa76-audio-video-ai-studio.streamlit.app/'
  );
  const [backendPublicUrl, setBackendPublicUrl] = useState('');

  const [savingConfig, setSavingConfig] = useState(false);
  const [pushingGithub, setPushingGithub] = useState(false);
  const [triggeringRender, setTriggeringRender] = useState(false);

  // Multi-cloud backup state
  const [snapshotInfo, setSnapshotInfo] = useState<SnapshotSummary | null>(null);
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(true);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [githubMirrorResult, setGithubMirrorResult] = useState<{
    rawDownloadUrl: string;
    catalogUrl: string;
  } | null>(null);
  const [externalWebhookSynced, setExternalWebhookSynced] = useState(false);

  // Autonomous Trend & Content Creator state
  const [trendFocus, setTrendFocus] = useState(
    'tendencias virales de música global, cine IA 5K, YouTube, TikTok y radio streaming'
  );
  const [autoTrendPilot, setAutoTrendPilot] = useState(false);
  const [isGeneratingTrend, setIsGeneratingTrend] = useState(false);
  const [trendStageLabel, setTrendStageLabel] = useState('');
  const [latestTrend, setLatestTrend] = useState<EnterpriseTrendPackage | null>(null);
  const [latestRenderedSong, setLatestRenderedSong] = useState<{
    song: AiGeneratedSong;
    audioUrl: string;
  } | null>(null);
  const [trendHistory, setTrendHistory] = useState<EnterpriseTrendPackage[]>([]);

  // Bóveda Autónoma WAV & Catálogo Universal (/api/vault/*)
  const [vaultCatalog, setVaultCatalog] = useState<VaultCatalogEntry[]>([]);
  const [isVaultProducing, setIsVaultProducing] = useState(false);
  const [vaultStreamVersion, setVaultStreamVersion] = useState<number>(() => Date.now());

  // Feedback / clipboard
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const previewAudioUrlRef = useRef<string | null>(null);
  const formDirtyRef = useRef(false);

  useEffect(() => {
    return () => {
      if (previewAudioUrlRef.current) {
        URL.revokeObjectURL(previewAudioUrlRef.current);
      }
    };
  }, []);

  const copyText = useCallback(async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 2000);
    } catch {
      setNotice({ type: 'err', text: 'No se pudo copiar al portapapeles.' });
    }
  }, []);

  const fetchDevAndBackupStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const [devRes, snapRes] = await Promise.all([
        fetch('/api/dev/status'),
        fetch('/api/backup/snapshot'),
      ]);
      if (devRes.ok) {
        const data = (await devRes.json()) as DevInfraStatus;
        setInfraStatus(data);
        if (!formDirtyRef.current) {
          setGithubRepo(data.githubRepo || '');
          setGithubBranch(data.githubBranch || 'main');
          setRenderServiceName(data.renderServiceName || 'basa-radio-ai-studio');
          setRenderServiceUrl(data.renderServiceUrl || '');
          setStreamlitAppUrl(
            data.streamlitAppUrl || 'https://basa76-audio-video-ai-studio.streamlit.app/'
          );
          setBackendPublicUrl(data.backendPublicUrl || window.location.origin);
        }
      }
      if (snapRes.ok) {
        const snap = (await snapRes.json()) as SnapshotSummary;
        setSnapshotInfo(snap);
      }
      const vaultRes = await fetch('/api/vault/catalog');
      if (vaultRes.ok) {
        const list = (await vaultRes.json()) as VaultCatalogEntry[];
        if (Array.isArray(list)) setVaultCatalog(list);
      }
    } catch {
      // keep silent during transient boot
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchDevAndBackupStatus();
  }, [fetchDevAndBackupStatus]);

  const handleVaultProduce = useCallback(async (mode: 'local-synth' | 'ai') => {
    setIsVaultProducing(true);
    setNotice(null);
    try {
      const resp = await fetch('/api/vault/produce-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          focus: trendFocus.trim() || 'tendencias música global y cine 5K',
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        production?: VaultCatalogEntry;
        error?: string;
      };
      if (!resp.ok || !data.production) {
        throw new Error(data.error || 'No se pudo generar en la bóveda WAV.');
      }
      setVaultCatalog((prev) => [data.production!, ...prev].slice(0, 40));
      setVaultStreamVersion(Date.now());
      setNotice({
        type: 'ok',
        text: `Bóveda WAV actualizó "${data.production.titulo_cancion}" (${data.production.bpm} BPM) lista para descarga y emisión.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error produciendo en la bóveda WAV.',
      });
    } finally {
      setIsVaultProducing(false);
    }
  }, [trendFocus]);

  const handleSyncLatestToVault = useCallback(async () => {
    setIsVaultProducing(true);
    setNotice(null);
    try {
      const topSong = aiSongs[0];
      const topProd = userProductions[0];
      const resp = await fetch('/api/vault/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tema_tendencia: topProd?.genre || topSong?.genre || 'BASA Dual-Band Global',
          titulo_cancion: topSong?.title || tracks[0]?.title || 'Señal Estelar BASA',
          bpm: topSong?.bpm || 124,
          guion_locutor: topSong?.vocalHookText || `Transmitiendo ${stationName} 24/7 en vivo.`,
          concepto_serie_5k: topProd
            ? {
                titulo: topProd.title,
                sinopsis: topProd.logline,
                resolucion: topProd.resolution,
                estado: 'Sincronizado en Bóveda Multi-Nube',
              }
            : undefined,
        }),
      });
      const resData = (await resp.json()) as {
        ok?: boolean;
        data?: VaultCatalogEntry;
        error?: string;
      };
      if (!resp.ok || !resData.data) {
        throw new Error(resData.error || 'No se pudo replicar en la bóveda universal.');
      }
      setVaultCatalog((prev) => [resData.data!, ...prev].slice(0, 40));
      setNotice({
        type: 'ok',
        text: 'Obra replicada en Bóveda Local, Espejo .basa_cloud_mirror y nodos multi-nube configurados.',
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error replicando en Bóveda Multi-Nube.',
      });
    } finally {
      setIsVaultProducing(false);
    }
  }, [aiSongs, stationName, tracks, userProductions]);

  const sanitizedBackupPayload = useMemo(() => {
    return {
      stationName,
      tracks: tracks.slice(0, 120).map((t) => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        album: t.album,
        genre: t.genre,
        duration: t.duration,
        fileSize: t.fileSize,
        isAiGenerated: Boolean(t.isAiGenerated),
        playCount: t.playCount,
        addedAt: t.addedAt,
      })),
      aiSongs: aiSongs.slice(0, 80).map((s) => ({
        id: s.id,
        title: s.title,
        artist: s.artist,
        genre: s.genre,
        bpm: s.bpm,
        mood: s.mood,
        lyrics: s.lyrics,
        youtubeTitle: s.youtubeTitle,
        createdAt: s.createdAt,
      })),
      playlists: playlists.slice(0, 40),
      productions: userProductions.slice(0, 80).map((p) => ({
        id: p.id,
        title: p.title,
        format: p.format,
        genre: p.genre,
        resolution: p.resolution,
        logline: p.logline,
        scenesCount: p.scenes?.length || 0,
        contractSigned: p.contractSigned,
        isPublicCatalog: p.isPublicCatalog,
        updatedAtMs: p.updatedAtMs,
      })),
    };
  }, [aiSongs, playlists, stationName, tracks, userProductions]);

  const runFullMultiCloudBackup = useCallback(
    async (silent = false) => {
      setIsBackingUp(true);
      if (!silent) setNotice(null);
      try {
        const snapResp = await fetch('/api/backup/snapshot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sanitizedBackupPayload),
        });
        const snapData = await snapResp.json();
        if (!snapResp.ok) {
          throw new Error(snapData?.error || 'Error guardando snapshot en el servidor.');
        }
        setExternalWebhookSynced(Boolean(snapData.externalWebhookSynced));

        let githubSyncedOk = false;
        if (infraStatus?.githubTokenConfigured && (githubRepo || infraStatus.githubRepo)) {
          const ghResp = await fetch('/api/backup/sync-github', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ repo: githubRepo || infraStatus.githubRepo }),
          });
          if (ghResp.ok) {
            const ghData = await ghResp.json();
            githubSyncedOk = true;
            setGithubMirrorResult({
              rawDownloadUrl: ghData.rawDownloadUrl,
              catalogUrl: ghData.catalogUrl,
            });
          }
        }

        await fetchDevAndBackupStatus();
        if (!silent) {
          setNotice({
            type: 'ok',
            text: githubSyncedOk
              ? `Copia multi-nube sincronizada (${snapData.checksum}) en Servidor, IndexedDB y GitHub Cloud.`
              : `Copia multi-nube guardada (${snapData.checksum}) en Servidor e IndexedDB. Lista para descargar o compartir.`,
          });
        }
      } catch (err) {
        if (!silent) {
          setNotice({
            type: 'err',
            text: err instanceof Error ? err.message : 'No se pudo completar el respaldo multi-nube.',
          });
        }
      } finally {
        setIsBackingUp(false);
      }
    },
    [fetchDevAndBackupStatus, githubRepo, infraStatus, sanitizedBackupPayload]
  );

  // Automatic 60s background multi-cloud snapshot when enabled
  useEffect(() => {
    if (!autoBackupEnabled) return;
    const timer = window.setInterval(() => {
      void runFullMultiCloudBackup(true);
    }, 60000);
    return () => window.clearInterval(timer);
  }, [autoBackupEnabled, runFullMultiCloudBackup]);

  const handleSaveDevConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setNotice(null);
    try {
      const resp = await fetch('/api/dev/configure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          githubRepo: githubRepo.trim(),
          githubBranch: githubBranch.trim() || 'main',
          renderServiceName: renderServiceName.trim() || 'basa-radio-ai-studio',
          renderServiceUrl: renderServiceUrl.trim(),
          streamlitAppUrl: streamlitAppUrl.trim(),
          backendPublicUrl: backendPublicUrl.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'No se pudo guardar la configuración de conexión.');
      }
      formDirtyRef.current = false;
      await fetchDevAndBackupStatus();
      setNotice({
        type: 'ok',
        text: 'Conexiones de GitHub, Render y Streamlit actualizadas y activas.',
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error guardando configuración.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handlePushInstallersToGithub = async () => {
    setPushingGithub(true);
    setNotice(null);
    try {
      const resp = await fetch('/api/dev/push-installer-to-github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo: githubRepo.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Error subiendo instaladores y CI/CD a GitHub.');
      }
      await fetchDevAndBackupStatus();
      setNotice({
        type: 'ok',
        text: `${data.files?.length || 8} archivos instaladores (render.yaml, install_basa_auto.sh/.ps1, app.py, GitHub Actions CI/CD) subidos a ${data.repo}.`,
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo publicar en GitHub.',
      });
    } finally {
      setPushingGithub(false);
    }
  };

  const handleTriggerRenderDeploy = async () => {
    setTriggeringRender(true);
    setNotice(null);
    try {
      const resp = await fetch('/api/dev/trigger-render-deploy', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'No se pudo iniciar el despliegue en Render.');
      }
      await fetchDevAndBackupStatus();
      setNotice({
        type: 'ok',
        text: 'Deploy Hook de Render ejecutado correctamente. Render está actualizando el sistema en vivo.',
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error conectando con Render Deploy Hook.',
      });
    } finally {
      setTriggeringRender(false);
    }
  };

  const handleSharePublicNetwork = async () => {
    const shareUrl = `${backendPublicUrl || window.location.origin}/?listen=1`;
    const shareText = `Escucha y descarga el catálogo multi-nube en vivo de ${stationName} (Radio Dual-Band, Música IA y Cine 5K): ${shareUrl}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${stationName} · Red Global 24/7`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // user canceled or fallback to clipboard
      }
    }
    await copyText('share-network', shareUrl);
    setNotice({
      type: 'ok',
      text: 'Enlace público universal (?listen=1) copiado para compartir en redes y dispositivos.',
    });
  };

  const runAutonomousTrendCycle = useCallback(
    async (publishImmediate: boolean) => {
      setIsGeneratingTrend(true);
      setNotice(null);
      setTrendStageLabel('Investigando tendencias globales de IA, audio y video en tiempo real...');
      try {
        const resp = await fetch('/api/ai/enterprise-trend-creator', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            focus: trendFocus.trim(),
            language: 'Español',
          }),
        });
        const pkg = (await resp.json()) as EnterpriseTrendPackage & { error?: string };
        if (!resp.ok || pkg.error) {
          throw new Error(pkg.error || 'No se pudo generar el paquete de tendencia Enterprise.');
        }

        setTrendStageLabel('Masterizando canción original WAV estéreo a partir de la tendencia...');
        const { blob, duration } = await renderAiSongToWav(pkg.musicBlueprint);

        const generatedSong: AiGeneratedSong = {
          ...pkg.musicBlueprint,
          id: `trend-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          promptUsed: trendFocus,
          trendTopic: pkg.trendHeadline,
          engineLabel: 'Enterprise Trend AI + Motor WAV 44.1kHz',
          hasVocal: false,
          duration,
          fileSize: blob.size,
          coverUrl:
            aiSongs.length % 2 === 0
              ? '/src/assets/images/basa_station_cover_1795431407775.jpg'
              : '/src/assets/images/basa_vinyl_night_1795431408333.jpg',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          audioBlob: blob,
        };

        await onSaveAiSong(generatedSong);
        await onPublishToRadio(generatedSong, publishImmediate);

        if (previewAudioUrlRef.current) {
          URL.revokeObjectURL(previewAudioUrlRef.current);
        }
        const audioUrl = URL.createObjectURL(blob);
        previewAudioUrlRef.current = audioUrl;

        setLatestRenderedSong({ song: generatedSong, audioUrl });
        setLatestTrend(pkg);
        setTrendHistory((prev) => [pkg, ...prev].slice(0, 8));

        setTrendStageLabel('Replicando obra nueva en la red multi-nube gratuita...');
        await runFullMultiCloudBackup(true);

        setTrendStageLabel('');
        setNotice({
          type: 'ok',
          text: `Producción "${generatedSong.title}" creada por tendencia, publicada en Radio Banda A y respaldada en la red multi-nube.`,
        });
      } catch (err) {
        setTrendStageLabel('');
        setNotice({
          type: 'err',
          text: err instanceof Error ? err.message : 'Error en ciclo autónomo de tendencias.',
        });
      } finally {
        setIsGeneratingTrend(false);
      }
    },
    [aiSongs.length, onPublishToRadio, onSaveAiSong, runFullMultiCloudBackup, trendFocus]
  );

  // Optional continuous 10-minute autonomous trend-to-production loop
  useEffect(() => {
    if (!autoTrendPilot) return;
    const timer = window.setInterval(() => {
      if (!isGeneratingTrend) {
        void runAutonomousTrendCycle(true);
      }
    }, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [autoTrendPilot, isGeneratingTrend, runAutonomousTrendCycle]);

  const effectiveRepoSlug = githubRepo.trim() || infraStatus?.githubRepo || '';
  const hasValidRepo = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(effectiveRepoSlug);

  const renderBlueprintLaunchUrl = hasValidRepo
    ? `https://render.com/deploy?repo=${encodeURIComponent(`https://github.com/${effectiveRepoSlug}`)}`
    : 'https://render.com/deploy';

  const streamlitCloudLaunchUrl = hasValidRepo
    ? `https://share.streamlit.io/deploy?repository=${encodeURIComponent(effectiveRepoSlug)}&branch=${encodeURIComponent(
        githubBranch || 'main'
      )}&mainModule=app.py`
    : 'https://share.streamlit.io/';

  const storageNodes = [
    {
      id: 'indexeddb',
      name: 'Nodo 1 · IndexedDB Local',
      desc: 'Audio WAV/MP3 completo y carátulas en caché del navegador',
      countLabel: `${tracks.length} pistas · ${aiSongs.length} obras IA`,
      active: true,
      icon: HardDrive,
    },
    {
      id: 'firestore',
      name: 'Nodo 2 · Firebase Firestore Cloud',
      desc: 'Películas 5K, series, contratos y catálogo público multiusuario',
      countLabel: `${userProductions.length} producciones`,
      active: true,
      icon: Database,
    },
    {
      id: 'runtime-mirror',
      name: 'Nodo 3 · Mirror Servidor BASA',
      desc: 'Snapshot JSON en vivo descargable y compartible online',
      countLabel: snapshotInfo ? `Checksum ${snapshotInfo.checksum}` : 'Listo para snapshot',
      active: Boolean(snapshotInfo),
      icon: Server,
    },
    {
      id: 'github-cloud',
      name: 'Nodo 4 · GitHub Cloud Free Mirror',
      desc: 'Respaldo gratis versionado en backups/basa_network_backup.json',
      countLabel: infraStatus?.githubTokenConfigured
        ? githubMirrorResult
          ? 'Sincronizado en repo'
          : 'Token conectado'
        : 'Pendiente GITHUB_TOKEN',
      active: Boolean(infraStatus?.githubTokenConfigured && hasValidRepo),
      icon: GitBranch,
    },
    {
      id: 'webhook-mirror',
      name: 'Nodo 5 · Webhook HTTPS Externo',
      desc: 'Replicación opcional a servidor externo o S3/R2 compatible',
      countLabel: infraStatus?.backupWebhookConfigured
        ? externalWebhookSynced
          ? 'Replicado en vivo'
          : 'Webhook listo'
        : 'Opcional en Secrets',
      active: Boolean(infraStatus?.backupWebhookConfigured),
      icon: Cloud,
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Header Telemetry & Navigation Strip */}
      <div className="bg-[#131722] border border-white/10 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-400 mb-1.5">
              <Rocket className="w-3.5 h-3.5" />
              <span>Suite DevOps, Red Multi-Nube y Tendencias Enterprise</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Instalador Autónomo, Multi-Nube Gratuita y Tendencias 24/7
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              Conecta tu repositorio GitHub, despliega con 1 clic en Render y Streamlit Cloud, respalda tu
              catálogo gratis en múltiples servidores online y produce música y cine 5K a partir de tendencias
              globales reales.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Nodos Activos</p>
              <p className="text-lg font-bold font-mono tabular-nums text-emerald-400">
                {infraStatus ? `${infraStatus.backupNodesCount}/5` : '3/5'}
              </p>
            </div>
            <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Obras en Red</p>
              <p className="text-lg font-bold font-mono tabular-nums text-white">
                {tracks.length + aiSongs.length + userProductions.length}
              </p>
            </div>
            <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3.5 py-2.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">Auto-Reparación</p>
              <button
                type="button"
                onClick={() => onNavigateSection('self-heal')}
                className="text-sm font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 mt-0.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Activa 5s</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('instalador')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'instalador'
                ? 'bg-rose-600 text-white'
                : 'bg-[#0B0E14] text-slate-300 hover:bg-white/5 border border-white/10'
            }`}
          >
            <Rocket className="w-4 h-4" />
            <span>Instalador & Lanzador (Render + Streamlit)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('multinube')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'multinube'
                ? 'bg-emerald-600 text-white'
                : 'bg-[#0B0E14] text-slate-300 hover:bg-white/5 border border-white/10'
            }`}
          >
            <Cloud className="w-4 h-4" />
            <span>Red Multi-Nube Gratuita & Descargas</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tendencias')}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'tendencias'
                ? 'bg-amber-600 text-white'
                : 'bg-[#0B0E14] text-slate-300 hover:bg-white/5 border border-white/10'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Tendencias IA & Producción Enterprise</span>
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
          <span className="flex-1">{notice.text}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: INSTALADOR, LANZADOR AUTOMÁTICO Y CONEXIÓN DESARROLLADORES     */}
      {/* ===================================================================== */}
      {activeTab === 'instalador' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Connection Form & Secret Status */}
          <div className="xl:col-span-7 space-y-6">
            <form
              onSubmit={handleSaveDevConfig}
              className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-rose-400" />
                  <span>Módulo de Conexión para Desarrolladores</span>
                </h2>
                <button
                  type="button"
                  onClick={() => void fetchDevAndBackupStatus()}
                  className="text-xs text-slate-300 hover:text-white flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/5 border border-white/10 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
                  <span>Verificar Estado</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Repositorio GitHub (propietario/repo)
                  </label>
                  <input
                    type="text"
                    value={githubRepo}
                    onChange={(e) => {
                      formDirtyRef.current = true;
                      setGithubRepo(e.target.value);
                    }}
                    placeholder="ej. basa76/basa-radio-ai-studio"
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Rama de Producción (Branch)
                  </label>
                  <input
                    type="text"
                    value={githubBranch}
                    onChange={(e) => {
                      formDirtyRef.current = true;
                      setGithubBranch(e.target.value);
                    }}
                    placeholder="main"
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Nombre Servicio en Render
                  </label>
                  <input
                    type="text"
                    value={renderServiceName}
                    onChange={(e) => {
                      formDirtyRef.current = true;
                      setRenderServiceName(e.target.value);
                    }}
                    placeholder="basa-radio-ai-studio"
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    URL Pública de Render (HTTPS)
                  </label>
                  <input
                    type="url"
                    value={renderServiceUrl}
                    onChange={(e) => {
                      formDirtyRef.current = true;
                      setRenderServiceUrl(e.target.value);
                    }}
                    placeholder="https://basa-radio-ai-studio.onrender.com"
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    URL App Streamlit Cloud
                  </label>
                  <input
                    type="url"
                    value={streamlitAppUrl}
                    onChange={(e) => {
                      formDirtyRef.current = true;
                      setStreamlitAppUrl(e.target.value);
                    }}
                    placeholder="https://basa76-audio-video-ai-studio.streamlit.app/"
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    URL Pública del Backend API
                  </label>
                  <input
                    type="url"
                    value={backendPublicUrl}
                    onChange={(e) => {
                      formDirtyRef.current = true;
                      setBackendPublicUrl(e.target.value);
                    }}
                    placeholder="https://ais-pre-..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-slate-400">
                  Último despliegue registrado:{' '}
                  <span className="font-mono text-slate-200">
                    {formatDateTime(infraStatus?.lastDeployAtMs || null)}
                  </span>
                </p>
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
                >
                  {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Guardar Conexión Directa</span>
                </button>
              </div>
            </form>

            {/* Read-only Secrets Verification Grid (Never collects secrets in UI) */}
            <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Estado de Credenciales Seguras (Settings &gt; Secrets / Entorno Servidor)
              </h3>
              <p className="text-xs text-slate-400">
                Por seguridad Enterprise, las llaves privadas nunca se almacenan en el navegador. Configúralas
                en <span className="text-slate-200 font-medium">Settings &gt; Secrets</span> de AI Studio o en
                Environment Variables de Render para activar la sincronización automática total.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {[
                  {
                    keyName: 'GEMINI_API_KEY',
                    ok: Boolean(infraStatus?.geminiConfigured),
                    role: 'Motor IA Gratis (Tendencias, Música, Cine y Auto-Reparación)',
                  },
                  {
                    keyName: 'GITHUB_TOKEN',
                    ok: Boolean(infraStatus?.githubTokenConfigured),
                    role: 'Auto-push de instaladores, CI/CD y respaldo en GitHub',
                  },
                  {
                    keyName: 'RENDER_DEPLOY_HOOK_URL',
                    ok: Boolean(infraStatus?.renderHookConfigured),
                    role: 'Auto-deploy directo en Render ante cada actualización',
                  },
                  {
                    keyName: 'BACKUP_WEBHOOK_URL',
                    ok: Boolean(infraStatus?.backupWebhookConfigured),
                    role: 'Réplica opcional a nodo de almacenamiento HTTPS externo',
                  },
                ].map((secret) => (
                  <div
                    key={secret.keyName}
                    className="bg-[#0B0E14] border border-white/10 rounded-lg p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold text-white">{secret.keyName}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{secret.role}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-mono shrink-0 ${
                        secret.ok
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                          : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                      }`}
                    >
                      {secret.ok ? 'ACTIVO' : 'SECRETS'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: 1-Click Auto-Launchers & Script Downloads */}
          <div className="xl:col-span-5 space-y-6">
            <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-emerald-400" />
                <span>Lanzador Automático GitHub + Render + Streamlit</span>
              </h2>
              <p className="text-xs text-slate-400">
                Publica de una sola vez el blueprint <code className="text-slate-200">render.yaml</code>, los
                instaladores <code className="text-slate-200">.sh / .ps1</code>, la app Streamlit y el flujo{' '}
                <code className="text-slate-200">auto_sync_basa.yml</code> para que cada push a GitHub
                actualice todo el sistema automáticamente.
              </p>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handlePushInstallersToGithub}
                  disabled={pushingGithub}
                  className="w-full px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
                >
                  {pushingGithub ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <GitBranch className="w-4 h-4" />
                  )}
                  <span>1. Subir Instaladores + Auto-CI a GitHub</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerRenderDeploy}
                  disabled={triggeringRender}
                  className="w-full px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
                >
                  {triggeringRender ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Server className="w-4 h-4" />
                  )}
                  <span>2. Disparar Deploy Hook en Render Ahora</span>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <a
                    href={renderBlueprintLaunchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2.5 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Lanzar en Render</span>
                  </a>

                  <a
                    href={streamlitCloudLaunchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2.5 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-rose-400" />
                    <span>Lanzar en Streamlit</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Direct Installer Downloads */}
            <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Download className="w-4 h-4 text-amber-400" />
                <span>Descargar Instaladores & Paquetes Oficiales</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    label: 'render.yaml (Blueprint)',
                    href: '/api/dev/download/render.yaml',
                  },
                  {
                    label: 'install_basa_auto.sh (Linux/Mac)',
                    href: '/api/dev/download/install_basa_auto.sh',
                  },
                  {
                    label: 'install_basa_auto.ps1 (Windows)',
                    href: '/api/dev/download/install_basa_auto.ps1',
                  },
                  {
                    label: 'auto_sync_basa.yml (CI/CD)',
                    href: '/api/dev/download/auto_sync_basa.yml',
                  },
                  {
                    label: 'app.py (Streamlit Sync)',
                    href: '/api/streamlit/export-app',
                  },
                  {
                    label: 'basa_ai_engine.py (Motor IA)',
                    href: '/api/streamlit/export-engine',
                  },
                  {
                    label: 'backend.py (Worker FastAPI)',
                    href: '/api/dev/download/backend.py',
                  },
                  {
                    label: 'dev_console.py (Núcleo Autónomo)',
                    href: '/api/dev/download/dev_console.py',
                  },
                  {
                    label: 'requirements.txt (Python Full)',
                    href: '/api/dev/download/requirements.txt',
                  },
                ].map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    download
                    className="px-3 py-2 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/10 text-xs text-slate-200 flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-mono">{item.label}</span>
                    <Download className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: RED MULTI-NUBE GRATUITA, RESPALDO AUTÓNOMO Y COMPARTIR         */}
      {/* ===================================================================== */}
      {activeTab === 'multinube' && (
        <div className="space-y-6">
          <div className="bg-[#131722] border border-white/10 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Cloud className="w-5 h-5 text-emerald-400" />
                <span>Red Multi-Nube Gratuita BASA (5 Nodos Distribuidos)</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Replica automáticamente tus temas, producciones IA, guiones 5K y listas en almacenamiento local,
                Firebase Firestore, Mirror del servidor, GitHub Cloud gratis y webhook externo opcional.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoBackupEnabled}
                  onChange={(e) => setAutoBackupEnabled(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>Auto-Respaldo 60s</span>
              </label>

              <button
                type="button"
                onClick={() => void runFullMultiCloudBackup(false)}
                disabled={isBackingUp}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
              >
                {isBackingUp ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>Ejecutar Copia Multi-Nube Ahora</span>
              </button>
            </div>
          </div>

          {/* 5 Distributed Nodes Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
            {storageNodes.map((node) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.id}
                  className="bg-[#131722] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <Icon className="w-4 h-4 text-emerald-400" />
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                          node.active
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-slate-300 border border-white/10'
                        }`}
                      >
                        {node.active ? 'En línea' : 'Opcional'}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white">{node.name}</p>
                    <p className="text-xs text-slate-400 mt-1">{node.desc}</p>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-cyan-300 pt-2 border-t border-white/10">
                    {node.countLabel}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Download & Share Everywhere Box */}
          <div className="bg-[#131722] border border-white/10 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <Download className="w-4 h-4 text-amber-400" />
                <span>Descarga Universal y Portabilidad</span>
              </h3>
              <p className="text-xs text-slate-400">
                Último snapshot:{' '}
                <span className="font-mono text-slate-200">
                  {formatDateTime(infraStatus?.lastBackupAtMs || snapshotInfo?.createdAtMs || null)}
                </span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                <a
                  href="/api/backup/download"
                  download="basa_network_backup.json"
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar Catálogo Completo (.JSON)</span>
                </a>

                {githubMirrorResult && (
                  <a
                    href={githubMirrorResult.catalogUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/15 text-sm text-white flex items-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4 text-emerald-400" />
                    <span>Ver Catálogo en GitHub</span>
                  </a>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-rose-400" />
                <span>Compartir en Internet, Redes y Dispositivos</span>
              </h3>
              <p className="text-xs text-slate-400">
                Enlace público de transmisión en vivo 24/7 para celulares, televisores, autos e internet.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleSharePublicNetwork}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Compartir Red Online</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void copyText('public-url', `${backendPublicUrl || window.location.origin}/?listen=1`)
                  }
                  className="px-4 py-2 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/15 text-sm text-white flex items-center gap-2 cursor-pointer"
                >
                  {copiedId === 'public-url' ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>Copiar URL de Escucha (?listen=1)</span>
                </button>

                {githubMirrorResult && (
                  <button
                    type="button"
                    onClick={() => void copyText('raw-gh', githubMirrorResult.rawDownloadUrl)}
                    className="px-4 py-2 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/15 text-sm text-white flex items-center gap-2 cursor-pointer"
                  >
                    {copiedId === 'raw-gh' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>Copiar Raw JSON Mirror</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Autonomous WAV Vault & Universal Catalog (/api/vault/*) */}
          <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Radio className="w-4 h-4 text-cyan-400" />
                  <span>Bóveda Autónoma WAV &amp; Catálogo Universal (basa_media_vault)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Genera pistas WAV estéreo reales 44.1 kHz en servidor, sincronízalas con FastAPI/Streamlit y transmite el audio vivo vía <code className="text-slate-200">/api/vault/listen</code>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isVaultProducing}
                  onClick={() => void handleVaultProduce('local-synth')}
                  className="px-3.5 py-2 rounded-lg bg-cyan-700 hover:bg-cyan-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {isVaultProducing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Music className="w-3.5 h-3.5" />}
                  <span>Sintetizar Pista WAV en Bóveda</span>
                </button>

                <button
                  type="button"
                  disabled={isVaultProducing}
                  onClick={() => void handleSyncLatestToVault()}
                  className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 disabled:opacity-50 border border-white/10 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Replicar Última Obra en Bóveda</span>
                </button>

                <a
                  href={`/api/vault/listen?v=${vaultStreamVersion}`}
                  download="basa_vault_live.wav"
                  className="px-3.5 py-2 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/15 text-xs text-slate-200 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  <span>Descargar WAV Vivo</span>
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              <div className="lg:col-span-5 bg-[#0B0E14] border border-white/10 rounded-lg p-3.5 space-y-2">
                <p className="text-xs font-medium text-slate-300">Stream Directo Bóveda WAV</p>
                <audio
                  key={vaultStreamVersion}
                  controls
                  src={`/api/vault/listen?v=${vaultStreamVersion}`}
                  className="w-full h-9"
                />
                <p className="text-[11px] font-mono text-slate-500">
                  Endpoint público CORS: /api/vault/listen · /api/vault/catalog
                </p>
              </div>

              <div className="lg:col-span-7 divide-y divide-white/8 bg-[#0B0E14] border border-white/10 rounded-lg max-h-48 overflow-y-auto">
                {vaultCatalog.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400">Sin entradas registradas en la bóveda aún.</p>
                ) : (
                  vaultCatalog.slice(0, 6).map((item, idx) => (
                    <div key={`${item.id}-${idx}`} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{item.titulo_cancion}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {item.tema_tendencia}
                          {item.concepto_serie_5k?.titulo ? ` · 5K: ${item.concepto_serie_5k.titulo}` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-amber-300 shrink-0">
                        {item.bpm} BPM
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: MOTOR DE TENDENCIAS IA & PRODUCCIÓN CONTINUA ENTERPRISE        */}
      {/* ===================================================================== */}
      {activeTab === 'tendencias' && (
        <div className="space-y-6">
          <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-400" />
                  <span>Investigador Autónomo de Tendencias → Canción WAV + Concepto 5K + Redes</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Usa Gemini con búsqueda web en vivo para detectar tendencias de alto valor, crear una
                  canción estéreo reproducible, publicarla en Radio Banda A, preparar concepto de serie 5K y
                  respaldar en la multi-nube.
                </p>
              </div>

              <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-slate-200 shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoTrendPilot}
                  onChange={(e) => setAutoTrendPilot(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>Piloto Autónomo 24/7 (cada 10 min)</span>
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={trendFocus}
                onChange={(e) => setTrendFocus(e.target.value)}
                placeholder="Tema o nicho global a investigar (ej. música latina viral, documental IA, cine 5K)..."
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0B0E14] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => void runAutonomousTrendCycle(true)}
                disabled={isGeneratingTrend}
                className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              >
                {isGeneratingTrend ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <TrendingUp className="w-4 h-4" />
                )}
                <span>Investigar y Producir Obra Ahora</span>
              </button>
            </div>

            {trendStageLabel && (
              <div className="text-xs font-mono text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-3.5 py-2 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{trendStageLabel}</span>
              </div>
            )}
          </div>

          {latestTrend && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left: Song Master + Sources */}
              <div className="xl:col-span-6 space-y-5">
                <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                        Tendencia Detectada en Vivo
                      </span>
                      <h3 className="text-lg font-bold text-white mt-0.5">{latestTrend.trendHeadline}</h3>
                    </div>
                  </div>
                  <p className="text-sm text-slate-300">{latestTrend.marketOpportunity}</p>

                  {latestTrend.sources?.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <p className="text-[11px] font-mono uppercase text-slate-400">Fuentes Web Reales</p>
                      <div className="flex flex-wrap gap-2">
                        {latestTrend.sources.map((src, idx) => (
                          <a
                            key={`${src.uri}-${idx}`}
                            href={src.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs px-2.5 py-1 rounded bg-[#0B0E14] border border-white/10 text-cyan-300 hover:text-cyan-200 flex items-center gap-1 max-w-[260px]"
                          >
                            <Globe className="w-3 h-3 shrink-0" />
                            <span className="truncate">{src.title}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {latestRenderedSong && (
                  <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Music className="w-5 h-5 text-rose-400" />
                        <div>
                          <h4 className="text-base font-semibold text-white">
                            {latestRenderedSong.song.title}
                          </h4>
                          <p className="text-xs text-slate-400">
                            {latestRenderedSong.song.genre} · {latestRenderedSong.song.bpm} BPM · Publicada en
                            Radio Banda A
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onPublishToRadio(latestRenderedSong.song, true)}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>Sonar en Vivo</span>
                      </button>
                    </div>

                    <audio controls src={latestRenderedSong.audioUrl} className="w-full" />

                    <pre className="text-xs text-slate-300 bg-[#0B0E14] border border-white/10 rounded-lg p-3 whitespace-pre-wrap max-h-44 overflow-y-auto font-sans">
                      {latestRenderedSong.song.lyrics}
                    </pre>
                  </div>
                )}
              </div>

              {/* Right: 5K Cinema Concept + Hooks + Enterprise Upgrades */}
              <div className="xl:col-span-6 space-y-5">
                <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Film className="w-5 h-5 text-indigo-400" />
                      <h4 className="text-base font-semibold text-white">
                        Concepto Serie / Película 5K Listo para Producir
                      </h4>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-indigo-950 border border-indigo-500/40 text-[11px] font-mono uppercase text-indigo-300">
                      {latestTrend.cinemaConcept.format}
                    </span>
                  </div>

                  <p className="text-base font-bold text-white">{latestTrend.cinemaConcept.title}</p>
                  <p className="text-xs text-indigo-300">{latestTrend.cinemaConcept.genre}</p>
                  <p className="text-sm text-slate-300">{latestTrend.cinemaConcept.logline}</p>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenCinemaIdea(
                        latestTrend.cinemaConcept.format || 'series',
                        `${latestTrend.cinemaConcept.title}: ${latestTrend.cinemaConcept.promptInput}`
                      )
                    }
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>Enviar Concepto al Estudio 5K</span>
                  </button>
                </div>

                {/* Viral Multi-Network Hooks */}
                <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-3">
                  <h4 className="text-sm font-semibold text-white">
                    Ganchos de Distribución Viral (YouTube / TikTok / Instagram)
                  </h4>
                  <div className="space-y-2.5 text-xs">
                    {[
                      {
                        id: 'yt',
                        label: 'YouTube Estreno SEO',
                        text: latestTrend.distributionHooks.youtubeTitle,
                      },
                      {
                        id: 'tt',
                        label: 'Hook 3s TikTok / Reels',
                        text: latestTrend.distributionHooks.tiktokHook,
                      },
                      {
                        id: 'ig',
                        label: 'Caption Instagram + Hashtags',
                        text: `${latestTrend.distributionHooks.instagramCaption} ${(
                          latestTrend.distributionHooks.viralTags || []
                        ).join(' ')}`,
                      },
                    ].map((item) => (
                      <div
                        key={item.id}
                        className="bg-[#0B0E14] border border-white/10 rounded-lg p-3 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono text-amber-400">{item.label}</p>
                          <p className="text-slate-200 mt-0.5">{item.text}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyText(item.id, item.text)}
                          className="p-1.5 rounded bg-white/5 hover:bg-white/10 text-slate-300 shrink-0 cursor-pointer"
                          aria-label={`Copiar ${item.label}`}
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Enterprise Engineering Upgrades */}
                <div className="bg-[#131722] border border-white/10 rounded-xl p-5 space-y-2.5">
                  <h4 className="text-sm font-semibold text-white">
                    Hoja de Ruta de Mejoras Automáticas a Suite Enterprise
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {(latestTrend.enterpriseUpgrades || []).map((upg, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{upg}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {trendHistory.length > 1 && (
            <div className="bg-[#131722] border border-white/10 rounded-xl p-5">
              <h4 className="text-sm font-semibold text-white mb-3">
                Historial de Tendencias Producidas ({trendHistory.length})
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {trendHistory.map((item, idx) => (
                  <button
                    key={`${item.createdAtMs}-${idx}`}
                    type="button"
                    onClick={() => setLatestTrend(item)}
                    className="text-left p-3 rounded-lg bg-[#0B0E14] hover:bg-white/5 border border-white/10 cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-white line-clamp-2">{item.trendHeadline}</p>
                    <p className="text-[11px] font-mono text-amber-400 mt-1">
                      {item.musicBlueprint?.genre} · {formatDateTime(item.createdAtMs)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
