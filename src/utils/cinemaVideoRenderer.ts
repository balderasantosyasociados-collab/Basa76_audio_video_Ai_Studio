import { CreativeProduction, ProductionCharacter, ProductionScene, VideoResolution } from '../types/radio';

export interface SceneTiming {
  scene: ProductionScene;
  sceneIdx: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface ProductionTimingPlan {
  introDur: number;
  outroDur: number;
  sceneTimings: SceneTiming[];
  totalDurationSec: number;
}

export function getResolutionDimensions(resolution: VideoResolution): {
  width: number;
  height: number;
  label: string;
} {
  switch (resolution) {
    case '5K':
      return { width: 5120, height: 2880, label: '5K High HD (5120×2880)' };
    case '4K':
      return { width: 3840, height: 2160, label: '4K UHD (3840×2160)' };
    case '1080p':
    default:
      return { width: 1920, height: 1080, label: 'Full HD (1920×1080)' };
  }
}

export function computeProductionTimingPlan(production: CreativeProduction): ProductionTimingPlan {
  const introDur = 3.2;
  const outroDur = 2.6;
  const scenes: ProductionScene[] =
    production.scenes.length > 0
      ? production.scenes
      : [
          {
            index: 1,
            title: production.title,
            durationLabel: '00:18',
            durationSec: 16,
            visualDescription: production.logline,
            cameraAndLighting: 'Cinematográfico Anamórfico 5K',
            dialogue: production.synopsis.slice(0, 160),
            narrationText: production.logline,
            accentColor: '#E11D48',
          },
        ];

  let cursor = introDur;
  const sceneTimings: SceneTiming[] = scenes.map((scene, idx) => {
    const dur = Math.max(8, Math.min(45, Number(scene.durationSec) || 15));
    const timing: SceneTiming = {
      scene,
      sceneIdx: idx,
      startSec: cursor,
      endSec: cursor + dur,
      durationSec: dur,
    };
    cursor += dur;
    return timing;
  });

  return {
    introDur,
    outroDur,
    sceneTimings,
    totalDurationSec: cursor + outroDur,
  };
}

export async function preloadProductionImages(
  production: CreativeProduction
): Promise<Map<string, HTMLImageElement>> {
  const urls = new Set<string>();
  for (const ch of production.characters || []) {
    if (ch.avatarUrl) urls.add(ch.avatarUrl);
  }
  for (const sc of production.scenes || []) {
    if (sc.imageUrl) urls.add(sc.imageUrl);
  }

  const map = new Map<string, HTMLImageElement>();
  await Promise.all(
    Array.from(urls).map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            map.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );
  return map;
}

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = 2;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;

  const wavBuffer = new ArrayBuffer(44 + length * numChannels * 2);
  const view = new DataView(wavBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + length * numChannels * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, length * numChannels * 2, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export async function buildMasterStoryAudioWav(params: {
  production: CreativeProduction;
  baseMusicBlob: Blob;
  narrationBlobsByScene?: Record<number, Blob>;
}): Promise<{ blob: Blob; duration: number; timingPlan: ProductionTimingPlan }> {
  const { production, baseMusicBlob, narrationBlobsByScene = {} } = params;
  const basePlan = computeProductionTimingPlan(production);

  // Decode base music bed
  const decodeCtx = new AudioContext();
  let musicBuffer: AudioBuffer;
  try {
    const rawBuf = await baseMusicBlob.arrayBuffer();
    musicBuffer = await decodeCtx.decodeAudioData(rawBuf);
  } finally {
    decodeCtx.close().catch(() => {});
  }

  // Decode any generated scene voiceovers and adjust scene duration if voice exceeds default
  const decodedVoices = new Map<number, AudioBuffer>();
  const voiceEntries = Object.entries(narrationBlobsByScene);
  if (voiceEntries.length > 0) {
    const vCtx = new AudioContext();
    try {
      for (const [k, vBlob] of voiceEntries) {
        const sceneIdx = Number(k);
        try {
          const ab = await vBlob.arrayBuffer();
          const decoded = await vCtx.decodeAudioData(ab);
          decodedVoices.set(sceneIdx, decoded);
        } catch {
          // Skip invalid voice clip gracefully
        }
      }
    } finally {
      vCtx.close().catch(() => {});
    }
  }

  // Recompute real scene timings if narration voices are longer than baseline
  let cursor = basePlan.introDur;
  const adjustedTimings: SceneTiming[] = basePlan.sceneTimings.map((st) => {
    const vBuf = decodedVoices.get(st.scene.index);
    const neededDur = vBuf ? Math.max(st.durationSec, Math.ceil(vBuf.duration + 2.4)) : st.durationSec;
    const next: SceneTiming = {
      ...st,
      startSec: cursor,
      endSec: cursor + neededDur,
      durationSec: neededDur,
    };
    cursor += neededDur;
    return next;
  });

  const finalPlan: ProductionTimingPlan = {
    introDur: basePlan.introDur,
    outroDur: basePlan.outroDur,
    sceneTimings: adjustedTimings,
    totalDurationSec: cursor + basePlan.outroDur,
  };

  const sampleRate = 44100;
  const totalSamples = Math.ceil(finalPlan.totalDurationSec * sampleRate);
  const offCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

  const masterComp = offCtx.createDynamicsCompressor();
  masterComp.threshold.value = -14;
  masterComp.ratio.value = 3.5;

  const musicBus = offCtx.createGain();
  musicBus.gain.setValueAtTime(0.01, 0);
  musicBus.gain.linearRampToValueAtTime(0.75, 0.8);
  musicBus.gain.setValueAtTime(0.75, Math.max(1, finalPlan.totalDurationSec - 2.0));
  musicBus.gain.linearRampToValueAtTime(0.001, finalPlan.totalDurationSec);

  musicBus.connect(masterComp);
  masterComp.connect(offCtx.destination);

  // Schedule looped orchestral bed over full story duration
  let loopCursor = 0;
  const mDur = Math.max(4, musicBuffer.duration);
  while (loopCursor < finalPlan.totalDurationSec) {
    const src = offCtx.createBufferSource();
    src.buffer = musicBuffer;
    src.connect(musicBus);
    src.start(loopCursor);
    loopCursor += mDur - 0.15;
  }

  // Schedule natural chapter voiceovers with smooth ducking
  for (const st of adjustedTimings) {
    const vBuf = decodedVoices.get(st.scene.index);
    if (!vBuf) continue;
    const voiceStart = st.startSec + 0.55;
    const voiceEnd = Math.min(finalPlan.totalDurationSec - 0.5, voiceStart + vBuf.duration);

    const vSrc = offCtx.createBufferSource();
    vSrc.buffer = vBuf;
    const vGain = offCtx.createGain();
    vGain.gain.value = 1.15;
    vSrc.connect(vGain);
    vGain.connect(masterComp);
    vSrc.start(voiceStart);

    // Duck music softly while narrator speaks
    musicBus.gain.setValueAtTime(0.75, Math.max(0.1, voiceStart - 0.25));
    musicBus.gain.linearRampToValueAtTime(0.24, voiceStart + 0.12);
    musicBus.gain.setValueAtTime(0.24, Math.max(voiceStart + 0.15, voiceEnd - 0.15));
    musicBus.gain.linearRampToValueAtTime(0.72, Math.min(finalPlan.totalDurationSec - 0.2, voiceEnd + 0.45));
  }

  const rendered = await offCtx.startRendering();
  return {
    blob: encodeWavFromAudioBuffer(rendered),
    duration: rendered.duration,
    timingPlan: finalPlan,
  };
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoomScale = 1,
  panXRatio = 0.5,
  panYRatio = 0.35
) {
  const iw = img.naturalWidth || 1;
  const ih = img.naturalHeight || 1;
  const baseRatio = Math.max(dw / iw, dh / ih);
  const drawW = iw * baseRatio * zoomScale;
  const drawH = ih * baseRatio * zoomScale;
  const overflowX = Math.max(0, drawW - dw);
  const overflowY = Math.max(0, drawH - dh);
  const drawX = dx - overflowX * panXRatio;
  const drawY = dy - overflowY * panYRatio;
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

function drawCircularPortrait(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  cx: number,
  cy: number,
  radius: number,
  borderColor: string,
  fallbackLetter: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    drawCoverImage(ctx, img, cx - radius, cy - radius, radius * 2, radius * 2, 1.05, 0.5, 0.22);
  } else {
    ctx.fillStyle = borderColor;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(radius * 0.9)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackLetter, cx, cy);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(2, radius * 0.08);
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth) {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawCartoonSceneLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scale: number,
  scene: ProductionScene,
  characters: ProductionCharacter[],
  elapsedSec: number,
  localProgress: number,
  accent: string,
  imageMap?: Map<string, HTMLImageElement>
) {
  const combinedHint = `${scene.title} ${scene.visualDescription}`.toLowerCase();

  // Vibrant Animated Sky (Disney Storybook palette)
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  if (combinedHint.includes('noche') || combinedHint.includes('madrugada') || combinedHint.includes('silencio')) {
    sky.addColorStop(0, '#0F172A');
    sky.addColorStop(0.65, '#1E1B4B');
    sky.addColorStop(1, '#312E81');
  } else {
    sky.addColorStop(0, '#0EA5E9');
    sky.addColorStop(0.6, '#38BDF8');
    sky.addColorStop(1, '#FEF08A');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Smiling Sun / Moon Orb
  const sunX = w * 0.82;
  const sunY = h * 0.22;
  const pulse = 1 + 0.06 * Math.sin(elapsedSec * 3);
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 15 * scale, sunX, sunY, 160 * scale * pulse);
  sunGlow.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
  sunGlow.addColorStop(0.45, 'rgba(251, 191, 36, 0.35)');
  sunGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 180 * scale, sunY - 180 * scale, 360 * scale, 360 * scale);

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Animated Drifting Clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let c = 0; c < 4; c++) {
    const cx = ((w * (0.15 + c * 0.26) + elapsedSec * (22 + c * 6)) % (w + 260 * scale)) - 130 * scale;
    const cy = h * (0.15 + (c % 2) * 0.09);
    ctx.beginPath();
    ctx.arc(cx, cy, 28 * scale, 0, Math.PI * 2);
    ctx.arc(cx + 28 * scale, cy - 8 * scale, 34 * scale, 0, Math.PI * 2);
    ctx.arc(cx + 58 * scale, cy, 26 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling Emerald Hills (Dominican valley)
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.68);
  ctx.quadraticCurveTo(w * 0.28, h * 0.52, w * 0.56, h * 0.66);
  ctx.quadraticCurveTo(w * 0.82, h * 0.76, w, h * 0.60);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.74);
  ctx.quadraticCurveTo(w * 0.35, h * 0.66, w * 0.72, h * 0.74);
  ctx.quadraticCurveTo(w * 0.88, h * 0.78, w, h * 0.71);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Contextual Animated 2D Props (Train / Bricks / Glowing Pencil / Stage)
  if (combinedHint.includes('tren') || combinedHint.includes('pimentel')) {
    const trainX = ((localProgress * (w + 460 * scale)) - 220 * scale);
    const trackY = h * 0.68;
    ctx.fillStyle = '#78350F';
    ctx.fillRect(0, trackY + 28 * scale, w, 8 * scale);
    // Locomotive body
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(trainX, trackY - 36 * scale, 130 * scale, 58 * scale, 10 * scale);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(trainX + 18 * scale, trackY - 56 * scale, 48 * scale, 22 * scale);
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(trainX + 26 * scale, trackY + 24 * scale, 14 * scale, 0, Math.PI * 2);
    ctx.arc(trainX + 70 * scale, trackY + 24 * scale, 14 * scale, 0, Math.PI * 2);
    ctx.arc(trainX + 108 * scale, trackY + 24 * scale, 14 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (combinedHint.includes('ladrillo') || combinedHint.includes('bloque') || combinedHint.includes('mayor')) {
    // Animated stack of terracotta bricks + sunlight glow
    const bx = w * 0.18;
    const by = h * 0.66;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4 - row; col++) {
        ctx.fillStyle = row % 2 === 0 ? '#EA580C' : '#C2410C';
        ctx.strokeStyle = '#FED7AA';
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.roundRect(bx + (col * 56 + row * 26) * scale, by - row * 28 * scale, 50 * scale, 24 * scale, 4 * scale);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    // Glowing Magic Pencil & Open Book motif
    const px = w * 0.22;
    const py = h * 0.56 + Math.sin(elapsedSec * 2.4) * 8 * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.28 + Math.sin(elapsedSec * 1.5) * 0.06);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-14 * scale, -75 * scale, 28 * scale, 130 * scale);
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.moveTo(-14 * scale, -75 * scale);
    ctx.lineTo(0, -104 * scale);
    ctx.lineTo(14 * scale, -75 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.moveTo(-5 * scale, -94 * scale);
    ctx.lineTo(0, -104 * scale);
    ctx.lineTo(5 * scale, -94 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Animated 2D Cartoon Character Trio ("Muñequitos") bouncing gently
  const castToDraw = (characters || []).slice(0, 3);
  const startCharX = w * 0.45;
  castToDraw.forEach((ch, idx) => {
    const bounce = Math.abs(Math.sin(elapsedSec * 3.6 + idx * 1.1)) * 12 * scale;
    const cx = startCharX + idx * 140 * scale;
    const cy = h * 0.68 - bounce;
    const outfit = ch.cartoonTone || (idx === 0 ? '#2563EB' : idx === 1 ? '#EC4899' : '#10B981');

    // Cartoon Body
    ctx.fillStyle = outfit;
    ctx.beginPath();
    ctx.roundRect(cx - 26 * scale, cy - 42 * scale, 52 * scale, 56 * scale, 16 * scale);
    ctx.fill();

    // Cartoon Head + Happy Face
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.arc(cx, cy - 66 * scale, 28 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Eyes
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(cx - 9 * scale, cy - 70 * scale, 3.5 * scale, 0, Math.PI * 2);
    ctx.arc(cx + 9 * scale, cy - 70 * scale, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Smile
    ctx.beginPath();
    ctx.arc(cx, cy - 62 * scale, 9 * scale, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = 2.5 * scale;
    ctx.strokeStyle = '#7C2D12';
    ctx.stroke();

    // Real Person Cameo Medallion hovering right over cartoon character shoulder!
    const avatarImg = ch.avatarUrl ? imageMap?.get(ch.avatarUrl) : undefined;
    if (avatarImg) {
      drawCircularPortrait(ctx, avatarImg, cx + 30 * scale, cy - 92 * scale, 24 * scale, '#FFFFFF', ch.name[0] || 'B');
    }
  });

  // Featured Real Scene Picture-in-Picture Storybook Frame (Right side)
  const sceneImg = scene.imageUrl ? imageMap?.get(scene.imageUrl) : undefined;
  if (sceneImg) {
    const fw = 300 * scale;
    const fh = 195 * scale;
    const fx = w - fw - 56 * scale;
    const fy = h * 0.18;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, 18 * scale);
    ctx.clip();
    drawCoverImage(ctx, sceneImg, fx, fy, fw, fh, 1.04 + localProgress * 0.06, 0.5, 0.32);
    ctx.restore();
    ctx.lineWidth = 5 * scale;
    ctx.strokeStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, 18 * scale);
    ctx.stroke();
  }

  // Cartoon Comic Title Pill & Speech Bubble
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(48 * scale, 62 * scale, 640 * scale, 92 * scale, 16 * scale);
  ctx.fill();
  ctx.lineWidth = 3 * scale;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FACC15';
  ctx.font = `700 ${Math.round(14 * scale)}px sans-serif`;
  ctx.fillText(`MUÑEQUITO GUÍA 2D · CAPÍTULO ${scene.index}`, 72 * scale, 94 * scale);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(28 * scale)}px sans-serif`;
  ctx.fillText(scene.title.slice(0, 44), 72 * scale, 134 * scale);
}

export function drawCinemaFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  production: CreativeProduction,
  elapsedSec: number,
  totalDurationSec: number,
  freqData?: Uint8Array,
  imageMap?: Map<string, HTMLImageElement>,
  visualModeOverride?: 'cinema' | 'cartoon',
  timingPlanOverride?: ProductionTimingPlan
): void {
  const plan = timingPlanOverride || computeProductionTimingPlan(production);
  const effectiveTotal = Math.max(plan.totalDurationSec, totalDurationSec || plan.totalDurationSec);
  const scale = w / 1280;

  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, w, h);

  // 1. INTRO BUMPER
  if (elapsedSec < plan.introDur) {
    const progress = elapsedSec / plan.introDur;
    const alpha = progress < 0.2 ? progress / 0.2 : progress > 0.85 ? (1 - progress) / 0.15 : 1;

    const rad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20 * scale, w * 0.5, h * 0.45, 560 * scale);
    rad.addColorStop(0, 'rgba(245, 158, 11, 0.34)');
    rad.addColorStop(0.5, 'rgba(225, 29, 72, 0.16)');
    rad.addColorStop(1, 'rgba(7, 9, 14, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Draw Cast Portraits Strip in Intro
    const chars = (production.characters || []).slice(0, 6);
    if (chars.length > 0) {
      const spacing = 84 * scale;
      const startX = w / 2 - ((chars.length - 1) * spacing) / 2;
      chars.forEach((ch, idx) => {
        const img = ch.avatarUrl ? imageMap?.get(ch.avatarUrl) : undefined;
        drawCircularPortrait(
          ctx,
          img,
          startX + idx * spacing,
          h * 0.26,
          30 * scale,
          ch.cartoonTone || '#F59E0B',
          ch.name[0] || 'B'
        );
      });
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F59E0B';
    ctx.font = `700 ${Math.round(17 * scale)}px sans-serif`;
    ctx.fillText(production.studioStyle.toUpperCase(), w / 2, h * 0.41);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(44 * scale)}px sans-serif`;
    ctx.fillText(production.title.slice(0, 44), w / 2, h * 0.51);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `500 ${Math.round(19 * scale)}px sans-serif`;
    ctx.fillText(
      `${production.genre}  ·  ${production.resolution} HIGH HD  ·  ${plan.sceneTimings.length} CAPÍTULOS`,
      w / 2,
      h * 0.60
    );
    ctx.restore();
    return;
  }

  // 2. CLOSING CREDITS BUMPER
  if (elapsedSec >= effectiveTotal - plan.outroDur) {
    const outProgress = (elapsedSec - (effectiveTotal - plan.outroDur)) / plan.outroDur;
    const alpha = outProgress < 0.25 ? outProgress / 0.25 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 30 * scale, w * 0.5, h * 0.5, 580 * scale);
    grad.addColorStop(0, 'rgba(16, 185, 129, 0.25)');
    grad.addColorStop(1, '#07090E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F59E0B';
    ctx.font = `700 ${Math.round(18 * scale)}px sans-serif`;
    ctx.fillText('PRODUCCIÓN COMPLETADA EN BASA-ESTRENO 5K', w / 2, h * 0.36);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(38 * scale)}px sans-serif`;
    ctx.fillText('"El destino no se hereda. Se escribe hoy."', w / 2, h * 0.48);

    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 ${Math.round(18 * scale)}px sans-serif`;
    ctx.fillText(production.title, w / 2, h * 0.58);
    ctx.restore();
    return;
  }

  // 3. ACTIVE CHAPTER / SCENE
  let activeTiming = plan.sceneTimings[plan.sceneTimings.length - 1];
  for (const st of plan.sceneTimings) {
    if (elapsedSec >= st.startSec && elapsedSec < st.endSec) {
      activeTiming = st;
      break;
    }
  }
  const scene = activeTiming.scene;
  const localProgress = Math.max(
    0,
    Math.min(1, (elapsedSec - activeTiming.startSec) / Math.max(1, activeTiming.durationSec))
  );
  const accent = /^#[0-9a-fA-F]{6}$/.test(scene.accentColor || '')
    ? scene.accentColor
    : '#E11D48';

  const activeMode = visualModeOverride || scene.visualMode || production.visualMode || 'cinema';

  if (activeMode === 'cartoon') {
    drawCartoonSceneLayer(
      ctx,
      w,
      h,
      scale,
      scene,
      production.characters || [],
      elapsedSec,
      localProgress,
      accent,
      imageMap
    );
  } else {
    // CINEMA REALISTA 5K MODE (Disney / Netflix / Columbia Ken Burns over Real Photos)
    const sceneImg = scene.imageUrl ? imageMap?.get(scene.imageUrl) : undefined;

    if (sceneImg && sceneImg.complete && sceneImg.naturalWidth > 0) {
      const kenZoom = 1.03 + localProgress * 0.11;
      const panX = activeTiming.sceneIdx % 2 === 0 ? 0.35 + localProgress * 0.3 : 0.65 - localProgress * 0.3;
      drawCoverImage(ctx, sceneImg, 0, 0, w, h, kenZoom, panX, 0.28);

      // Rich Cinematic Gradient Scrim for contrast & readability
      const scrim = ctx.createLinearGradient(0, 0, 0, h);
      scrim.addColorStop(0, 'rgba(7, 9, 14, 0.72)');
      scrim.addColorStop(0.28, 'rgba(7, 9, 14, 0.18)');
      scrim.addColorStop(0.62, 'rgba(7, 9, 14, 0.35)');
      scrim.addColorStop(1, 'rgba(7, 9, 14, 0.90)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, w, h);

      // Subtle warm cinematic lens flare
      const flareX = w * (0.2 + 0.6 * localProgress);
      const flare = ctx.createRadialGradient(flareX, h * 0.25, 10 * scale, flareX, h * 0.25, 380 * scale);
      flare.addColorStop(0, `${accent}33`);
      flare.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, w, h);
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0B0E14');
      grad.addColorStop(0.55, '#131926');
      grad.addColorStop(1, '#07090E');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const orbX = w * (0.3 + 0.4 * Math.sin(elapsedSec * 0.4 + activeTiming.sceneIdx));
      const orbY = h * (0.35 + 0.15 * Math.cos(elapsedSec * 0.3));
      const glow = ctx.createRadialGradient(orbX, orbY, 10 * scale, orbX, orbY, 460 * scale);
      glow.addColorStop(0, `${accent}44`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }

    // Widescreen Cinema Letterbox Bars (2.39:1 feel)
    const barH = Math.round(54 * scale);
    ctx.fillStyle = '#040508';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);

    // Top bar info
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `600 ${Math.round(13 * scale)}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(
      `${production.title.slice(0, 40).toUpperCase()}  ·  ${
        production.format === 'series' ? `CAPÍTULO ${scene.index}` : `ESCENA ${scene.index}`
      } DE ${plan.sceneTimings.length}`,
      42 * scale,
      33 * scale
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#F59E0B';
    ctx.fillText(`${production.resolution} HIGH HD`, w - 42 * scale, 33 * scale);

    // Real Cast Medallions Strip (Top-Right inside Cinema frame)
    const castList = (production.characters || []).slice(0, 4);
    castList.forEach((ch, idx) => {
      const img = ch.avatarUrl ? imageMap?.get(ch.avatarUrl) : undefined;
      if (!img) return;
      drawCircularPortrait(
        ctx,
        img,
        w - (58 + idx * 54) * scale,
        barH + 46 * scale,
        22 * scale,
        accent,
        ch.name[0] || 'B'
      );
    });

    // Lower-Third Title & Scene Description Card
    ctx.textAlign = 'left';
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(15 * scale)}px sans-serif`;
    ctx.fillText(
      `${scene.cameraAndLighting || 'Cinematografía 5K'}  ·  ${scene.durationLabel}`,
      56 * scale,
      h - barH - 188 * scale
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(32 * scale)}px sans-serif`;
    ctx.fillText(scene.title.slice(0, 56), 56 * scale, h - barH - 146 * scale);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = `400 ${Math.round(18 * scale)}px sans-serif`;
    const descLines = wrapTextLines(ctx, scene.visualDescription || '', w - 120 * scale, 2);
    descLines.forEach((ln, idx) => {
      ctx.fillText(ln, 56 * scale, h - barH - (112 - idx * 24) * scale);
    });
  }

  const barH = Math.round(54 * scale);

  // Audio Spectrum Bar along bottom edge
  if (freqData) {
    const bars = 44;
    const bw = (w - 112 * scale) / bars;
    for (let i = 0; i < bars; i++) {
      const val = freqData[i % freqData.length] / 255;
      const bh = Math.max(3 * scale, val * 36 * scale);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.7;
      ctx.fillRect(56 * scale + i * bw, h - barH - bh - 4 * scale, bw * 0.68, bh);
    }
    ctx.globalAlpha = 1;
  }

  // Narration / Dialogue Subtitle Box (both Cinema and Cartoon modes)
  const subtitleSource = scene.narrationText || scene.dialogue;
  if (subtitleSource) {
    const fade = localProgress < 0.08 ? localProgress / 0.08 : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.fillStyle = activeMode === 'cartoon' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(5, 8, 15, 0.84)';
    ctx.beginPath();
    ctx.roundRect(w * 0.08, h - barH - 74 * scale, w * 0.84, 62 * scale, 12 * scale);
    ctx.fill();
    if (activeMode === 'cartoon') {
      ctx.lineWidth = 3 * scale;
      ctx.strokeStyle = accent;
      ctx.stroke();
    }

    ctx.fillStyle = activeMode === 'cartoon' ? '#0F172A' : '#F8FAFC';
    ctx.font = `600 ${Math.round(18 * scale)}px sans-serif`;
    const subLines = wrapTextLines(ctx, `"${subtitleSource}"`, w * 0.78, 2);
    subLines.forEach((ln, idx) => {
      const baseY = subLines.length > 1 ? h - barH - (46 - idx * 22) * scale : h - barH - 36 * scale;
      ctx.fillText(ln, w / 2, baseY);
    });
    ctx.restore();
  }
}

export async function exportProductionVideoWebM(params: {
  production: CreativeProduction;
  soundtrackBlob: Blob;
  exportResolution: VideoResolution;
  visualModeOverride?: 'cinema' | 'cartoon';
  timingPlanOverride?: ProductionTimingPlan;
  onProgress: (pct: number) => void;
}): Promise<Blob> {
  const {
    production,
    soundtrackBlob,
    exportResolution,
    visualModeOverride,
    timingPlanOverride,
    onProgress,
  } = params;
  const dims = getResolutionDimensions(exportResolution);

  // Preload all cast & scene photos so exported frames contain real images cleanly
  const imageMap = await preloadProductionImages(production);

  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d')!;

  const audioCtx = new AudioContext();
  const arrayBuf = await soundtrackBlob.arrayBuffer();
  const audioBuffer = await audioCtx.decodeAudioData(arrayBuf);

  const src = audioCtx.createBufferSource();
  src.buffer = audioBuffer;
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 128;
  const dest = audioCtx.createMediaStreamDestination();
  src.connect(analyser);
  analyser.connect(dest);

  const videoStream = canvas.captureStream(24);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond:
      exportResolution === '5K' ? 14_000_000 : exportResolution === '4K' ? 10_000_000 : 6_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  // Real full story duration (NO artificial 24s cap!)
  const renderDuration = Math.max(8, audioBuffer.duration);
  const freqData = new Uint8Array(analyser.frequencyBinCount);
  const startTime = performance.now();

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      audioCtx.close().catch(() => {});
      resolve(new Blob(chunks, { type: 'video/webm' }));
    };
  });

  recorder.start(500);
  src.start(0);

  await new Promise<void>((resolveLoop) => {
    const tick = () => {
      const elapsed = (performance.now() - startTime) / 1000;
      onProgress(Math.min(100, Math.round((elapsed / renderDuration) * 100)));
      analyser.getByteFrequencyData(freqData);
      drawCinemaFrame(
        ctx,
        dims.width,
        dims.height,
        production,
        elapsed,
        renderDuration,
        freqData,
        imageMap,
        visualModeOverride,
        timingPlanOverride
      );

      if (elapsed >= renderDuration) {
        try {
          src.stop();
        } catch {
          // ignore
        }
        recorder.stop();
        resolveLoop();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  return donePromise;
}
