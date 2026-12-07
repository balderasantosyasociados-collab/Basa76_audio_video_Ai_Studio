import React, { useState } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Shuffle,
  Volume2,
  VolumeX,
  ArrowLeft,
  Car,
  Tv,
  Smartphone,
  Copy,
  Check,
  Film,
  Radio,
} from 'lucide-react';
import {
  BandBPoolFilter,
  BandBState,
  CreativeProduction,
  PlaybackState,
  RadioStream,
  StationConfig,
  Track,
} from '../types/radio';
import { formatTime } from '../utils/id3Parser';
import { CoverArtwork } from './CoverArtwork';
import { CinemaPlayerModal } from './CinemaPlayerModal';

interface PublicDevicePlayerViewProps {
  config: StationConfig;
  playback: PlaybackState;
  bandB: BandBState;
  currentTrack: Track | null;
  currentStream: RadioStream | null;
  publicCatalog: CreativeProduction[];
  onToggleBandAPlay: () => void;
  onBandANext: () => void;
  onBandAPrev: () => void;
  onSetMasterVolume: (vol: number) => void;
  onToggleBandBPlay: () => void;
  onBandBNextRandom: () => void;
  onSetBandBVolume: (vol: number) => void;
  onToggleBandBMute: () => void;
  onSetBandBFilter: (filter: BandBPoolFilter) => void;
  onExitDeviceMode: () => void;
}

export const PublicDevicePlayerView: React.FC<PublicDevicePlayerViewProps> = ({
  config,
  playback,
  bandB,
  currentTrack,
  currentStream,
  publicCatalog,
  onToggleBandAPlay,
  onBandANext,
  onBandAPrev,
  onSetMasterVolume,
  onToggleBandBPlay,
  onBandBNextRandom,
  onSetBandBVolume,
  onToggleBandBMute,
  onSetBandBFilter,
  onExitDeviceMode,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [cinemaPreview, setCinemaPreview] = useState<CreativeProduction | null>(null);

  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?listen=1` : '/?listen=1';

  const bandATitle =
    playback.mode === 'stream' && currentStream
      ? currentStream.name
      : currentTrack?.title || 'BASA Radio · Estrenos';
  const bandASubtitle =
    playback.mode === 'stream' && currentStream
      ? `${currentStream.genre} · En Directo`
      : currentTrack
      ? `${currentTrack.artist} · ${currentTrack.genre}`
      : 'Listo para emitir';

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#F4F6F9] p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Device Bar */}
        <header className="rounded-xl border border-white/10 bg-[#121722] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <CoverArtwork
              src="/src/assets/images/basa_station_cover_1795431407775.jpg"
              alt={config.stationName}
              size="sm"
              className="w-11 h-11 rounded-lg border border-white/10 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="text-rose-400 font-semibold">Receptor Universal 100% Online</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Car className="w-3.5 h-3.5" /> Auto IA
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Tv className="w-3.5 h-3.5" /> Smart TV
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5" /> Móvil
                </span>
              </div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                {config.stationName} · Dual-Band En Vivo
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'Enlace Copiado' : 'Copiar Enlace Dispositivos'}</span>
            </button>

            <button
              type="button"
              onClick={onExitDeviceMode}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Abrir Estudio Master</span>
            </button>
          </div>
        </header>

        {/* Dual-Band Large Touch Receivers */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Band A Receiver */}
          <section className="rounded-2xl border border-rose-500/30 bg-[#121722] p-6 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="text-rose-400 font-semibold flex items-center gap-1.5">
                <Radio className="w-4 h-4" />
                <span>BANDA A · ESTRENOS Y PRODUCCIÓN IA</span>
              </span>
              <span className="font-mono tabular-nums">
                {playback.mode === 'stream' ? 'LIVE' : `${formatTime(playback.currentTime)} / ${formatTime(playback.duration)}`}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <CoverArtwork
                src={playback.mode === 'track' ? currentTrack?.coverUrl : undefined}
                alt={bandATitle}
                size="lg"
                className="w-20 h-20 rounded-xl border border-white/10 shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-white truncate">{bandATitle}</h2>
                <p className="text-sm text-slate-400 truncate mt-1">{bandASubtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onBandAPrev}
                  disabled={playback.mode === 'stream'}
                  className="p-3.5 rounded-xl bg-[#0B0E14] border border-white/10 text-white hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <SkipBack className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={onToggleBandAPlay}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-sm font-bold text-white cursor-pointer"
                >
                  {playback.isPlaying ? (
                    <>
                      <Pause className="w-5 h-5 fill-current" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5 fill-current" />
                      <span>Escuchar</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onBandANext}
                  disabled={playback.mode === 'stream'}
                  className="p-3.5 rounded-xl bg-[#0B0E14] border border-white/10 text-white hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-slate-300" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={config.masterVolume}
                  onChange={(e) => onSetMasterVolume(Number(e.target.value))}
                  aria-label="Volumen Banda A"
                  className="studio-slider w-28"
                />
              </div>
            </div>
          </section>

          {/* Band B Receiver */}
          <section className="rounded-2xl border border-amber-500/30 bg-[#121722] p-6 space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="text-amber-300 font-semibold">
                BANDA B · TEMAS Y PELÍCULAS GUARDADAS (ALEATORIO)
              </span>
              <span className="font-mono tabular-nums">
                {formatTime(bandB.currentTime)} / {formatTime(bandB.duration)}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <CoverArtwork
                src={bandB.currentItem?.coverUrl}
                alt={bandB.currentItem?.title || 'Banda B'}
                size="lg"
                className="w-20 h-20 rounded-xl border border-white/10 shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-white truncate">
                  {bandB.currentItem?.title || 'Archivo Aleatorio Dual-Band'}
                </h2>
                <p className="text-sm text-slate-400 truncate mt-1">
                  {bandB.currentItem
                    ? `${bandB.currentItem.subtitle} · ${bandB.currentItem.genre}`
                    : `${bandB.poolCount} temas y películas listas en archivo`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleBandBPlay}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-sm font-bold text-white cursor-pointer"
                >
                  {bandB.isPlaying ? (
                    <>
                      <Pause className="w-5 h-5 fill-current" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5 fill-current" />
                      <span>Escuchar</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onBandBNextRandom}
                  className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-[#0B0E14] border border-white/10 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer"
                >
                  <Shuffle className="w-4 h-4 text-amber-300" />
                  <span>Aleatorio</span>
                </button>
                <div className="flex items-center p-1 rounded-lg bg-[#0B0E14] border border-white/10">
                  {(
                    [
                      { id: 'all', label: 'Todo' },
                      { id: 'music', label: 'Música' },
                      { id: 'cinema', label: 'Cine' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSetBandBFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                        bandB.poolFilter === f.id
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleBandBMute}
                  className="p-1.5 rounded text-slate-300 hover:text-white cursor-pointer"
                >
                  {bandB.isMuted || bandB.volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-amber-300" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={bandB.isMuted ? 0 : bandB.volume}
                  onChange={(e) => onSetBandBVolume(Number(e.target.value))}
                  aria-label="Volumen Banda B"
                  className="studio-slider w-28"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Public 5K Cinema & Series Streaming Showcase */}
        <section className="rounded-2xl border border-white/10 bg-[#121722] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Film className="w-4 h-4 text-amber-300" />
                <span>Cartelera Streaming 5K High HD (Smart TV, Tablet y Móvil)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Películas, series y estrenos audiovisuales en directo desde BASA Studios.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-400">
              {publicCatalog.length} disponibles
            </span>
          </div>

          {publicCatalog.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">
              Publica cualquier serie o película en Cartelera 5K desde Crear Espacio para transmitirla en todos tus dispositivos.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {publicCatalog.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-[#0B0E14] border border-white/10 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-amber-300 font-semibold">
                      {item.format.toUpperCase()} · {item.resolution} High HD
                    </p>
                    <h4 className="text-sm font-bold text-white line-clamp-1">{item.title}</h4>
                    <p className="text-xs text-slate-400 line-clamp-2">{item.logline}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCinemaPreview(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Ver Streaming 5K</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {cinemaPreview && (
        <CinemaPlayerModal
          production={cinemaPreview}
          isOwner={false}
          onOpenContract={() => {}}
          onOpenPayment={() => {}}
          onClose={() => setCinemaPreview(null)}
        />
      )}
    </div>
  );
};
