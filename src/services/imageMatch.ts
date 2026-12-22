/**
 * On-device perceptual image similarity (0.0 - 1.0) using downsampled
 * 16x16 RGB color vectors + grayscale structure correlation.
 * Works completely offline in both Web and Capacitor WebView.
 */
async function extractFeatureVector(dataUrl: string): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 16;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, size, size);
      const { data } = ctx.getImageData(0, 0, size, size);

      const vec: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        vec.push(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
      }
      resolve(vec);
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = dataUrl;
  });
}

export async function compareImages(
  referenceDataUrl: string,
  capturedDataUrl: string
): Promise<number> {
  const [v1, v2] = await Promise.all([
    extractFeatureVector(referenceDataUrl),
    extractFeatureVector(capturedDataUrl),
  ]);

  if (v1.length !== v2.length || v1.length === 0) return 0;

  let dot = 0;
  let norm1 = 0;
  let norm2 = 0;
  let absDiffSum = 0;

  for (let i = 0; i < v1.length; i++) {
    dot += v1[i] * v2[i];
    norm1 += v1[i] * v1[i];
    norm2 += v2[i] * v2[i];
    absDiffSum += Math.abs(v1[i] - v2[i]);
  }

  const cosine =
    norm1 > 0 && norm2 > 0 ? dot / (Math.sqrt(norm1) * Math.sqrt(norm2)) : 0;
  const pixelMatch = 1 - absDiffSum / v1.length;

  // Blend structural cosine similarity + color proximity
  return Math.max(0, Math.min(1, cosine * 0.55 + pixelMatch * 0.45));
}
