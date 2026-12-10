export type NavSection =
  | 'studio'
  | 'ai-studio'
  | 'creative-studio'
  | 'cinema-vault'
  | 'master-control'
  | 'library'
  | 'playlists'
  | 'streams'
  | 'equalizer'
  | 'self-heal'
  | 'enterprise-dev'
  | 'basa-estreno';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  duration: number; // seconds
  fileSize: number; // bytes
  mimeType: string;
  fileName: string;
  coverUrl?: string; // data URL or static asset path
  isFavorite: boolean;
  isJingle: boolean;
  isStarter?: boolean;
  isAiGenerated?: boolean;
  lyrics?: string;
  playCount: number;
  addedAt: number;
  audioBlob?: Blob; // persisted in IndexedDB
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
}

export interface RadioStream {
  id: string;
  name: string;
  genre: string;
  url: string;
  country: string;
  bitrate?: string;
  isCustom?: boolean;
}

export interface EqBand {
  frequency: number;
  label: string;
  gain: number; // -12 to +12 dB
}

export interface StationConfig {
  stationName: string;
  slogan: string;
  frequencyLabel: string;
  crossfadeSeconds: number; // 0 to 8
  autoDjEnabled: boolean;
  shuffleEnabled: boolean;
  repeatMode: 'all' | 'one' | 'off';
  masterVolume: number; // 0 to 1
  eqBands: number[]; // 5 gains in dB
  eqPresetName: string;
  compressorEnabled: boolean;
}

export interface PlaybackState {
  mode: 'track' | 'stream';
  currentTrackId: string | null;
  currentStreamId: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isCrossfading: boolean;
  micActive: boolean;
  micError: string | null;
  streamError: string | null;
  activeJingleId: string | null;
}

export type DrumStyle =
  | 'reggaeton'
  | 'trap'
  | 'house'
  | 'lofi'
  | 'pop'
  | 'rock'
  | 'afrobeat'
  | 'synthwave';

export interface AiTrendItem {
  id: string;
  topic: string;
  sourcePlatform: string;
  suggestedGenre: string;
  mood: string;
  bpm: number;
  angle: string;
  musicPrompt: string;
}

export interface AiTrendSource {
  title: string;
  uri: string;
}

export interface AiSongBlueprint {
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  musicalKey: string;
  mood: string;
  drumStyle: DrumStyle;
  sunoPrompt: string;
  lyrics: string;
  vocalHookText: string;
  vocalStyle: string;
  youtubeTitle: string;
  youtubeDescription: string;
  youtubeTags: string[];
  socialCaption: string;
  chordProgression: number[][];
  bassNotes: number[];
  melodyNotes: number[];
}

export interface AiGeneratedSong extends AiSongBlueprint {
  id: string;
  promptUsed: string;
  trendTopic?: string;
  engineLabel: string;
  hasVocal: boolean;
  duration: number;
  fileSize: number;
  coverUrl: string;
  publishedTrackId?: string;
  createdAt: number;
  updatedAt: number;
  audioBlob: Blob;
}

export type ProductionFormat = 'music' | 'video' | 'series' | 'movie';
export type SourceBasis = 'original' | 'myth' | 'real_history';
export type VideoResolution = '1080p' | '4K' | '5K';
export type LicenseTier =
  | 'none'
  | 'free_registered_cedido'
  | 'music_single'
  | 'video_5k'
  | 'series_film_master';

export interface ProductionCharacter {
  name: string;
  role: string;
  description: string;
  avatarUrl?: string;
  cartoonTone?: string;
}

export interface ProductionScene {
  index: number;
  title: string;
  durationLabel: string;
  durationSec?: number;
  visualDescription: string;
  cameraAndLighting: string;
  dialogue: string;
  narrationText?: string;
  imageUrl?: string;
  visualMode?: 'cinema' | 'cartoon';
  accentColor: string;
}

export interface CreativeProduction {
  id: string;
  ownerId: string;
  ownerName: string;
  format: ProductionFormat;
  sourceBasis: SourceBasis;
  studioStyle: string;
  targetPlatform: string;
  resolution: VideoResolution;
  promptInput: string;
  title: string;
  genre: string;
  rating: string;
  logline: string;
  synopsis: string;
  lyrics: string;
  soundtrackPrompt: string;
  bpm: number;
  drumStyle: DrumStyle;
  chordProgression: number[][];
  bassNotes: number[];
  melodyNotes: number[];
  characters: ProductionCharacter[];
  scenes: ProductionScene[];
  visualMode?: 'cinema' | 'cartoon';
  allowDirectDownload?: boolean;
  contractSigned: boolean;
  contractSignerName?: string;
  contractDocumentId?: string;
  contractHash?: string;
  isPaid: boolean;
  licenseTier: LicenseTier;
  isPublicCatalog: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RecentPlayEntry {
  trackId: string;
  playedAt: number;
}

export interface YouTubePremierePlan {
  premiereTitle: string;
  alternativeTitles: string[];
  premiereDescription: string;
  pinnedLiveChatMessage: string;
  first30SecondsHook: string;
  thumbnailConcept: string;
  youtubeTags: string[];
  premiereCountdownScript: string;
  topOneHourlyChecklist: string[];
  shortsHooks: string[];
  viralSocialPost: string;
}

export type BandBPoolFilter = 'all' | 'music' | 'cinema';

export interface BandBItem {
  id: string;
  sourceKind: 'track' | 'ai_song' | 'cinema';
  title: string;
  subtitle: string;
  genre: string;
  duration: number;
  coverUrl?: string;
  trackRefId?: string;
  production?: CreativeProduction;
}

export interface BandBState {
  currentItem: BandBItem | null;
  isPlaying: boolean;
  isPreparing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  poolFilter: BandBPoolFilter;
  poolCount: number;
  error: string | null;
}

export interface BroadcastProgramSlot {
  id: string;
  timeRange: string;
  showTitle: string;
  band: 'Band A · Estrenos' | 'Band B · Aleatorio' | 'Dual-Band Simultáneo';
  genreFocus: string;
  hostMode: string;
  active: boolean;
}

export interface StreamlitBridgeState {
  connected: boolean;
  streamlitAppUrl: string;
  lastHeartbeatMs: number | null;
  autoSyncEnabled: boolean;
  lastLocutorAudioUrl?: string;
}

export interface SocialNetworkCampaign {
  platform: 'YouTube' | 'TikTok' | 'Instagram' | 'Facebook' | 'Spotify & DSPs';
  monetizationModel: string;
  headline: string;
  caption: string;
  hashtags: string[];
  hookScript: string;
  scheduleSlot: string;
  callToAction: string;
}

export interface MonetizationCampaign {
  id: string;
  workTitle: string;
  workFormat: string;
  estimatedReachLabel: string;
  revenueStreams: string[];
  networks: SocialNetworkCampaign[];
  automationChecklist: string[];
  createdAtMs: number;
}

export type CreationEngineMode =
  | 'audio'
  | 'music'
  | 'song'
  | 'prompt'
  | 'series'
  | 'video'
  | 'movie';

export interface PromptPackResult {
  title: string;
  idea: string;
  genre: string;
  sunoMurekaPrompt: string;
  audioPodcastPrompt: string;
  songLyricsHook: string;
  video5kPrompt: string;
  coverArtPrompt: string;
  seriesMovieLogline: string;
  viralTags: string[];
  createdAtMs: number;
}

export interface AudioProductionResult {
  id: string;
  title: string;
  genre: string;
  summary: string;
  spokenScript: string;
  voiceName: string;
  audioBlob: Blob;
  audioUrl: string;
  durationSec: number;
  createdAtMs: number;
}

export type SelfHealSeverity = 'ok' | 'warning' | 'critical';

export interface WatchdogFileCheck {
  path: string;
  status: 'ok' | 'warning' | 'error';
  sizeBytes: number;
  detail: string;
}

export interface ServerWatchdogReport {
  ok: boolean;
  uptimeSec: number;
  memoryMb: number;
  distReady: boolean;
  geminiAvailable: boolean;
  filesChecked: number;
  healthyCount: number;
  issuesFound: number;
  autoRepairedCount: number;
  mirrorCount?: number;
  autoRestoredFiles?: string[];
  checks: WatchdogFileCheck[];
  timestamp: number;
}

export interface SystemSubsystemCheck {
  id: string;
  name: string;
  status: SelfHealSeverity;
  summary: string;
  details: string;
  repairedAutomatically: boolean;
}

export interface SelfHealRepairEvent {
  id: string;
  timestamp: number;
  subsystem: string;
  severity: SelfHealSeverity;
  issue: string;
  actionTaken: string;
  source: 'auto-5s' | 'ai-gemini' | 'manual';
}

export interface AiSelfHealAnalysis {
  severity: SelfHealSeverity;
  rootCause: string;
  isRepairableFile: boolean;
  repairedContent: string;
  repairPlan: string[];
  systemImprovements: string[];
  preventiveRule: string;
  analyzedAtMs: number;
  modelUsed: string;
}

export interface DevInfraStatus {
  githubRepo: string;
  githubBranch: string;
  renderServiceName: string;
  renderServiceUrl: string;
  streamlitAppUrl: string;
  backendPublicUrl: string;
  githubTokenConfigured: boolean;
  renderHookConfigured: boolean;
  backupWebhookConfigured: boolean;
  geminiConfigured: boolean;
  lastBackupAtMs: number | null;
  lastDeployAtMs: number | null;
  backupNodesCount: number;
}

export interface EnterpriseTrendPackage {
  trendHeadline: string;
  marketOpportunity: string;
  sources: AiTrendSource[];
  musicBlueprint: AiSongBlueprint;
  cinemaConcept: {
    title: string;
    format: ProductionFormat;
    logline: string;
    promptInput: string;
    genre: string;
  };
  distributionHooks: {
    youtubeTitle: string;
    tiktokHook: string;
    instagramCaption: string;
    viralTags: string[];
  };
  enterpriseUpgrades: string[];
  createdAtMs: number;
}

export interface BasaEstrenoScene {
  number: number;
  title: string;
  setting: string;
  description: string;
  narrationText?: string;
  emotion: string;
  camera: string;
  lighting: string;
  sound: string;
  durationLabel?: string;
  durationSec?: number;
  imageUrl?: string;
  visualMode?: 'cinema' | 'cartoon';
  accentColor?: string;
}

export interface BasaEstrenoProject {
  id: string;
  title: string;
  format: 'movie' | 'series';
  visualMode?: 'cinema' | 'cartoon';
  genre: string;
  resolution: string;
  aspect_ratio: string;
  language: string;
  visual_style: string;
  soundtrack: string;
  logline: string;
  synopsis: string;
  lyrics: string;
  bpm: number;
  drumStyle: DrumStyle;
  chordProgression: number[][];
  bassNotes: number[];
  melodyNotes: number[];
  characters: ProductionCharacter[];
  scenes: BasaEstrenoScene[];
  patternId: string;
  created: string;
}

export interface BasaEstrenoPatternPreset {
  id: string;
  name: string;
  format: 'movie' | 'series';
  genre: string;
  resolution: string;
  aspectRatio: string;
  visualStyle: string;
  soundtrackStyle: string;
  defaultSceneCount: number;
  continuityRule: string;
  negativePrompt: string;
  description: string;
}

export interface VaultCatalogEntry {
  id: string;
  timestamp: string;
  tema_tendencia: string;
  titulo_cancion: string;
  bpm: number;
  guion_locutor: string;
  concepto_serie_5k?: {
    titulo: string;
    sinopsis: string;
    resolucion?: string;
    estado?: string;
  };
  archivo_wav?: string;
  listenUrl?: string;
  replicated_nodes?: {
    local_vault: boolean;
    mirror_backup: boolean;
    github: boolean;
    webhook: boolean;
  };
}
