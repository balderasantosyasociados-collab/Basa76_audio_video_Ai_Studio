import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AiGeneratedSong,
  BandBItem,
  BandBPoolFilter,
  BandBState,
  CreativeProduction,
  Track,
} from '../types/radio';
import { renderAiSongToWav } from '../utils/aiMusicRenderer';

interface UseBandBEngineProps {
  tracks: Track[];
  aiSongs: AiGeneratedSong[];
  productions: CreativeProduction[];
}

export function useBandBEngine({
  tracks,
  aiSongs,
  productions,
}: UseBandBEngineProps) {
  const [poolFilter, setPoolFilterState] = useState<BandBPoolFilter>('all');
  const [currentItem, setCurrentItem] = useState<BandBItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.75);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const renderedCinemaBlobsRef = useRef<Map<string, { blob: Blob; duration: number }>>(new Map());
  const recentIdsRef = useRef<string[]>([]);

  // Build deduplicated pool across saved music, saved AI songs, and saved movies/series
  const fullPool = useMemo<BandBItem[]>(() => {
    const items: BandBItem[] = [];
    const seenTrackIds = new Set<string>();

    for (const track of tracks) {
      if (track.isJingle || !track.audioBlob) continue;
      seenTrackIds.add(track.id);
      items.push({
        id: `track:${track.id}`,
        sourceKind: track.isAiGenerated ? 'ai_song' : 'track',
        title: track.title,
        subtitle: `${track.artist} · ${track.album}`,
        genre: track.genre,
        duration: track.duration,
        coverUrl: track.coverUrl,
        trackRefId: track.id,
      });
    }

    for (const song of aiSongs) {
      if (song.publishedTrackId && seenTrackIds.has(song.publishedTrackId)) {
        continue;
      }
      if (!song.audioBlob) continue;
      items.push({
        id: `ai:${song.id}`,
        sourceKind: 'ai_song',
        title: song.title,
        subtitle: `${song.artist} · IA Guardada`,
        genre: song.genre,
        duration: song.duration,
        coverUrl: song.coverUrl,
      });
    }

    const seenProdIds = new Set<string>();
    for (const prod of productions) {
      if (seenProdIds.has(prod.id)) continue;
      seenProdIds.add(prod.id);
      const formatLabel =
        prod.format === 'series'
          ? 'Serie'
          : prod.format === 'movie'
          ? 'Película'
          : prod.format === 'video'
          ? 'Video 5K'
          : 'Banda Sonora';
      items.push({
        id: `cinema:${prod.id}`,
        sourceKind: 'cinema',
        title: prod.title,
        subtitle: `${formatLabel} · ${prod.studioStyle}`,
        genre: prod.genre,
        duration: 36,
        production: prod,
      });
    }

    return items;
  }, [tracks, aiSongs, productions]);

  const filteredPool = useMemo(() => {
    if (poolFilter === 'all') return fullPool;
    if (poolFilter === 'music') {
      return fullPool.filter(
        (item) =>
          item.sourceKind === 'track' ||
          item.sourceKind === 'ai_song' ||
          item.production?.format === 'music'
      );
    }
    return fullPool.filter(
      (item) =>
        item.sourceKind === 'cinema' &&
        (item.production?.format === 'series' ||
          item.production?.format === 'movie' ||
          item.production?.format === 'video')
    );
  }, [fullPool, poolFilter]);

  const filteredPoolRef = useRef(filteredPool);
  filteredPoolRef.current = filteredPool;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const aiSongsRef = useRef(aiSongs);
  aiSongsRef.current = aiSongs;
  const currentItemRef = useRef(currentItem);
  currentItemRef.current = currentItem;

  const ensureAudioGraph = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.crossOrigin = 'anonymous';
      el.preload = 'auto';
      audioRef.current = el;
    }

    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(audioRef.current);
      const gain = ctx.createGain();
      gain.gain.value = isMuted ? 0 : volume;
      source.connect(gain);
      gain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      gainNodeRef.current = gain;
    }

    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
  }, [isMuted, volume]);

  useEffect(() => {
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(
        isMuted ? 0 : volume,
        audioCtxRef.current.currentTime,
        0.04
      );
    } else if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [isMuted, volume]);

  const resolveBlobForItem = useCallback(async (item: BandBItem): Promise<{ blob: Blob; duration: number } | null> => {
    if (item.sourceKind === 'track' || (item.sourceKind === 'ai_song' && item.trackRefId)) {
      const foundTrack = tracksRef.current.find((t) => t.id === item.trackRefId);
      if (foundTrack?.audioBlob) {
        return { blob: foundTrack.audioBlob, duration: foundTrack.duration };
      }
    }

    if (item.sourceKind === 'ai_song') {
      const rawId = item.id.replace(/^ai:/, '');
      const foundAi = aiSongsRef.current.find((s) => s.id === rawId || `ai-track-${s.id}` === item.trackRefId);
      if (foundAi?.audioBlob) {
        return { blob: foundAi.audioBlob, duration: foundAi.duration };
      }
    }

    if (item.sourceKind === 'cinema' && item.production) {
      const cached = renderedCinemaBlobsRef.current.get(item.production.id);
      if (cached) return cached;

      const prod = item.production;
      const rendered = await renderAiSongToWav({
        title: prod.title,
        artist: prod.studioStyle,
        genre: prod.genre,
        bpm: prod.bpm || 105,
        musicalKey: 'C Minor',
        mood: prod.studioStyle,
        drumStyle: prod.drumStyle || 'pop',
        sunoPrompt: prod.soundtrackPrompt || prod.logline,
        lyrics: prod.lyrics || '',
        vocalHookText: prod.title,
        vocalStyle: 'Cinematic Soundtrack',
        youtubeTitle: prod.title,
        youtubeDescription: prod.logline,
        youtubeTags: [prod.genre],
        socialCaption: prod.logline,
        chordProgression: prod.chordProgression,
        bassNotes: prod.bassNotes,
        melodyNotes: prod.melodyNotes,
      });
      renderedCinemaBlobsRef.current.set(prod.id, rendered);
      return rendered;
    }

    return null;
  }, []);

  const playSpecificItem = useCallback(
    async (item: BandBItem) => {
      setError(null);
      setIsPreparing(true);
      try {
        ensureAudioGraph();
        const media = await resolveBlobForItem(item);
        if (!media || !audioRef.current) {
          setIsPreparing(false);
          setError('No se pudo cargar el audio de este elemento guardado.');
          return;
        }

        if (currentObjectUrlRef.current) {
          URL.revokeObjectURL(currentObjectUrlRef.current);
          currentObjectUrlRef.current = null;
        }

        const url = URL.createObjectURL(media.blob);
        currentObjectUrlRef.current = url;

        const el = audioRef.current;
        el.src = url;
        el.currentTime = 0;

        setCurrentItem({ ...item, duration: media.duration });
        setDuration(media.duration);
        setCurrentTime(0);

        recentIdsRef.current = [item.id, ...recentIdsRef.current.filter((id) => id !== item.id)].slice(0, 6);

        await el.play();
        setIsPlaying(true);
      } catch (err) {
        setIsPlaying(false);
        setError(
          err instanceof Error
            ? err.message
            : 'Pulsa reproducir en Banda B para activar el segundo ambiente.'
        );
      } finally {
        setIsPreparing(false);
      }
    },
    [ensureAudioGraph, resolveBlobForItem]
  );

  const playNextRandom = useCallback(() => {
    const pool = filteredPoolRef.current;
    if (pool.length === 0) {
      setError('No hay temas ni películas guardadas en este filtro de Banda B.');
      return;
    }
    const currId = currentItemRef.current?.id;
    const candidates = pool.filter(
      (item) => item.id !== currId && !recentIdsRef.current.slice(0, 2).includes(item.id)
    );
    const activeSet = candidates.length > 0 ? candidates : pool.filter((item) => item.id !== currId);
    const finalPool = activeSet.length > 0 ? activeSet : pool;
    const picked = finalPool[Math.floor(Math.random() * finalPool.length)];
    playSpecificItem(picked);
  }, [playSpecificItem]);

  const togglePlayPause = useCallback(() => {
    const el = audioRef.current;
    if (!currentItemRef.current || !el || !el.src) {
      playNextRandom();
      return;
    }
    ensureAudioGraph();
    if (el.paused) {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setError('El navegador bloqueó la reproducción hasta interactuar.'));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [ensureAudioGraph, playNextRandom]);

  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (clamped > 0) setIsMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((m) => !m);
  }, []);

  const setPoolFilter = useCallback(
    (next: BandBPoolFilter) => {
      setPoolFilterState(next);
    },
    []
  );

  // Sync HTMLAudioElement events
  useEffect(() => {
    ensureAudioGraph();
    const el = audioRef.current;
    if (!el) return;

    const handleTime = () => {
      setCurrentTime(el.currentTime || 0);
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      playNextRandom();
    };

    el.addEventListener('timeupdate', handleTime);
    el.addEventListener('ended', handleEnded);

    return () => {
      el.removeEventListener('timeupdate', handleTime);
      el.removeEventListener('ended', handleEnded);
    };
  }, [ensureAudioGraph, playNextRandom]);

  // Cleanup URL and AudioContext on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (currentObjectUrlRef.current) {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const bandB: BandBState = {
    currentItem,
    isPlaying,
    isPreparing,
    currentTime,
    duration,
    volume,
    isMuted,
    poolFilter,
    poolCount: filteredPool.length,
    error,
  };

  return {
    bandB,
    bandBPool: filteredPool,
    playNextRandom,
    togglePlayPause,
    setVolume,
    toggleMute,
    setPoolFilter,
    playSpecificItem,
  };
}
