import { IMAGE_BUCKET, supabase, supabaseConfigured } from './supabase';

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_IMAGE_FILE_BYTES = 25 * 1024 * 1024;
export const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg']);
export const MAX_VIDEO_FILE_BYTES = 200 * 1024 * 1024;

export function isValidImageFile(file: File): boolean {
  return ALLOWED_IMAGE_TYPES.has(file.type) && file.size > 0 && file.size <= MAX_IMAGE_FILE_BYTES;
}

export function isValidVideoFile(file: File): boolean {
  return ALLOWED_VIDEO_TYPES.has(file.type) && file.size > 0 && file.size <= MAX_VIDEO_FILE_BYTES;
}

export function sanitizeStorageFilename(filename: string): string {
  return (filename || 'file')
    .replace(/\.\./g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function resizeImageToDataUrl(
  file: File,
  maxDim: number,
  forceJpeg = false
): Promise<string | null> {
  if (!isValidImageFile(file)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result !== 'string') {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const c = canvas.getContext('2d');
        if (!c) {
          resolve(null);
          return;
        }
        c.drawImage(img, 0, 0, w, h);
        const isPng = !forceJpeg && file.type.includes('png');
        resolve(canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.85));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function imageSrcToBlob(
  src: string,
  maxDim: number,
  mime: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const c = canvas.getContext('2d');
      if (!c) {
        resolve(null);
        return;
      }
      c.drawImage(img, 0, 0, w, h);
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function uploadImageBlob(
  blob: Blob,
  folder: string,
  ext: string
): Promise<string | null> {
  if (!supabaseConfigured || !supabase) return null;
  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeExt = ext.replace(/[^a-zA-Z0-9]/g, '');
  const path = `${safeFolder}/${Date.now()}-${randomId()}.${safeExt}`;
  const uploadResult = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, blob, { contentType: blob.type });
  if (uploadResult.error) {
    console.error('Image upload failed:', uploadResult.error);
    return null;
  }
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

export function storagePathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${IMAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rel = url.slice(idx + marker.length);
  if (rel.includes('..')) return null;
  return rel;
}

export async function deleteImageByUrl(url: string | null | undefined): Promise<void> {
  const path = storagePathFromUrl(url);
  if (!path || !supabaseConfigured || !supabase) return;
  await supabase.storage.from(IMAGE_BUCKET).remove([path]);
}

export async function resizeFileToStorageUrl(
  file: File,
  maxDim: number,
  folder: string
): Promise<string | null> {
  if (!isValidImageFile(file)) return null;
  const dataUrl = await new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = (ev) => resolve(typeof ev.target?.result === 'string' ? ev.target.result : null);
    reader.readAsDataURL(file);
  });
  if (!dataUrl) return null;
  const blob = await imageSrcToBlob(dataUrl, maxDim, 'image/webp', 0.85);
  if (!blob) return null;
  if (!supabaseConfigured) {
    return dataUrl;
  }
  return uploadImageBlob(blob, folder, 'webp');
}

export async function makeThumbnailAtUrl(
  src: string,
  maxDim: number,
  folder: string
): Promise<string | null> {
  const blob = await imageSrcToBlob(src, maxDim, 'image/webp', 0.8);
  if (!blob) return null;
  if (!supabaseConfigured) {
    return src;
  }
  return uploadImageBlob(blob, folder, 'webp');
}

export async function uploadBlogInlineImage(file: File): Promise<string | null> {
  if (!isValidImageFile(file)) return null;
  if (file.type === 'image/gif') {
    if (!supabaseConfigured) {
      return new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onerror = () => resolve(null);
        reader.onload = (ev) =>
          resolve(typeof ev.target?.result === 'string' ? ev.target.result : null);
        reader.readAsDataURL(file);
      });
    }
    return uploadImageBlob(file, 'blog-inline', 'gif');
  }
  return resizeFileToStorageUrl(file, 1200, 'blog-inline');
}

export function captureVideoFrame(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const videoEl = document.createElement('video');
    videoEl.muted = true;
    videoEl.preload = 'auto';
    videoEl.src = url;
    let settled = false;
    const finish = (val: string | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve(val);
    };

    videoEl.addEventListener('loadeddata', () => {
      videoEl.currentTime = Math.min(1, (videoEl.duration || 2) / 2);
    });
    videoEl.addEventListener('seeked', async () => {
      const canvas = document.createElement('canvas');
      canvas.width = videoEl.videoWidth || 480;
      canvas.height = videoEl.videoHeight || 270;
      const c = canvas.getContext('2d');
      if (!c) {
        finish(null);
        return;
      }
      c.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        async (blob) => {
          const uploaded = blob ? await uploadImageBlob(blob, 'archive-video-thumb', 'webp') : null;
          finish(uploaded);
        },
        'image/webp',
        0.85
      );
    });
    videoEl.addEventListener('error', () => finish(null));
  });
}
