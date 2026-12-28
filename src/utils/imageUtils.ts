/**
 * Client-side student photo processing utilities.
 * Validates, center-crops to a square passport ratio, and compresses images
 * so base64 data URLs stay fast and fit comfortably in localStorage.
 */

export const MAX_SOURCE_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image.'));
    img.src = src;
  });
}

/**
 * Validates and compresses an uploaded/captured image file into a crisp square JPEG data URL.
 * Typical output size: 25–65 KB at 480x480px.
 */
export async function processStudentPhotoFile(
  file: File,
  outputSize = 480,
  quality = 0.85
): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error('Image is too large. Please select a photo under 20 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    if (!width || !height) {
      throw new Error('Invalid image dimensions.');
    }

    // Center-crop to square portrait (bias slightly upward so faces stay centered)
    const cropSize = Math.min(width, height);
    const sx = Math.max(0, (width - cropSize) / 2);
    const sy = Math.max(0, (height - cropSize) * 0.3);

    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return await readFileAsDataUrl(file);
    }

    // Fill with white in case source PNG/WebP has transparency
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outputSize, outputSize);
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, outputSize, outputSize);

    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    // Fallback for uncommon formats (e.g. HEIC decoded natively by browser via FileReader)
    return await readFileAsDataUrl(file);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Generates a clean SVG initials avatar data URL when a student photo is reset/missing.
 */
export function buildInitialsAvatar(name: string): string {
  const parts = (name || 'Student').trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (parts[0]?.slice(0, 2) || 'ST').toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#004ac6" />
        <stop offset="100%" stop-color="#1e3a8a" />
      </linearGradient>
    </defs>
    <rect width="240" height="240" fill="url(#bg)" />
    <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-family="Inter, system-ui, sans-serif" font-size="88" font-weight="700">${initials}</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Validates and resizes an uploaded school logo while preserving its original aspect ratio
 * and transparency (PNG/WebP), without cropping or distorting the emblem.
 */
export async function processSchoolLogoFile(
  file: File,
  maxDimension = 512,
  quality = 0.9
): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (PNG, JPG, WebP, or SVG).');
  }

  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error('Logo image is too large. Please select a file under 20 MB.');
  }

  // Keep small SVG logos crisp and intact
  if (file.type === 'image/svg+xml' && file.size <= 250 * 1024) {
    return await readFileAsDataUrl(file);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    if (!width || !height) {
      throw new Error('Invalid image dimensions.');
    }

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return await readFileAsDataUrl(file);
    }

    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Preserve alpha transparency for PNG/WebP/GIF; use JPEG for opaque JPG uploads
    const prefersTransparent =
      file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/gif';

    if (prefersTransparent) {
      const pngData = canvas.toDataURL('image/png');
      // If PNG base64 is very large (> 350 KB), try WebP compression with alpha support
      if (pngData.length > 350 * 1024) {
        const webpData = canvas.toDataURL('image/webp', quality);
        if (webpData.startsWith('data:image/webp') && webpData.length < pngData.length) {
          return webpData;
        }
      }
      return pngData;
    }

    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return await readFileAsDataUrl(file);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

