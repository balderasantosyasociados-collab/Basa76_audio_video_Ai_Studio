export interface PreparedStoryMediaFile {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf' | 'video' | 'text';
  dataBase64?: string;
  textContent?: string;
  previewUrl?: string;
  sizeLabel: string;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function extractVideoKeyframeDataUrl(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => URL.revokeObjectURL(objectUrl);

    video.onloadeddata = () => {
      try {
        video.currentTime = Math.min(1.5, (video.duration || 2) * 0.25);
      } catch {
        cleanup();
        resolve(undefined);
      }
    };

    video.onseeked = () => {
      try {
        const w = Math.min(1280, video.videoWidth || 1280);
        const h = Math.min(720, video.videoHeight || 720);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          cleanup();
          resolve(dataUrl);
          return;
        }
      } catch {
        // ignore video capture error
      }
      cleanup();
      resolve(undefined);
    };

    video.onerror = () => {
      cleanup();
      resolve(undefined);
    };

    video.src = objectUrl;
  });
}

export async function prepareStoryMediaFiles(fileList: FileList | File[]): Promise<PreparedStoryMediaFile[]> {
  const files = Array.from(fileList).slice(0, 6);
  const prepared: PreparedStoryMediaFile[] = [];

  for (const file of files) {
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel = sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
    const mime = (file.type || '').toLowerCase();
    const lowerName = file.name.toLowerCase();

    if (mime.startsWith('text/') || /\.(txt|md|json|csv|srt)$/i.test(lowerName)) {
      const textContent = await file.text();
      prepared.push({
        id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType: mime || 'text/plain',
        kind: 'text',
        textContent: textContent.slice(0, 4000),
        sizeLabel,
      });
      continue;
    }

    if (mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(lowerName)) {
      const dataUrl = await readFileAsDataUrl(file);
      prepared.push({
        id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType: mime || 'image/jpeg',
        kind: 'image',
        dataBase64: dataUrl,
        previewUrl: dataUrl,
        sizeLabel,
      });
      continue;
    }

    if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
      if (file.size <= 8 * 1024 * 1024) {
        const dataUrl = await readFileAsDataUrl(file);
        prepared.push({
          id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: 'application/pdf',
          kind: 'pdf',
          dataBase64: dataUrl,
          sizeLabel,
        });
      }
      continue;
    }

    if (mime.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(lowerName)) {
      const keyframe = await extractVideoKeyframeDataUrl(file);
      if (keyframe) {
        prepared.push({
          id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: `${file.name} (Fotograma clave)`,
          mimeType: 'image/jpeg',
          kind: 'video',
          dataBase64: keyframe,
          previewUrl: keyframe,
          sizeLabel,
        });
      } else if (file.size <= 7 * 1024 * 1024) {
        const dataUrl = await readFileAsDataUrl(file);
        prepared.push({
          id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: mime || 'video/mp4',
          kind: 'video',
          dataBase64: dataUrl,
          sizeLabel,
        });
      }
    }
  }

  return prepared;
}
