export interface ImageMatchResult {
  overall: number; // 0.0 - 1.0 combined score
  structure: number; // 0.0 - 1.0 lighting-invariant ZNCC luminance structure
  edges: number; // 0.0 - 1.0 Sobel gradient/edge alignment
  color: number; // 0.0 - 1.0 normalized chromaticity similarity
}

interface ImageFeatures {
  gray: Float32Array;
  edgeHist: Float32Array;
  chromaHist: Float32Array;
}

const GRID_SIZE = 24;

async function extractFeatures(dataUrl: string): Promise<ImageFeatures> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = GRID_SIZE;
      canvas.height = GRID_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }

      // Center-crop to square so portrait vs landscape aspect ratios align cleanly
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, GRID_SIZE, GRID_SIZE);

      const { data } = ctx.getImageData(0, 0, GRID_SIZE, GRID_SIZE);
      const total = GRID_SIZE * GRID_SIZE;
      const gray = new Float32Array(total);
      const chromaHist = new Float32Array(24); // 8 bins each for normalized r, g, b ratios

      for (let i = 0; i < total; i++) {
        const r = data[i * 4];
        const g = data[i * 4 + 1];
        const b = data[i * 4 + 2];

        // Perceptual luminance
        gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;

        // Lighting-normalized chromaticity (r / (r+g+b))
        const sum = r + g + b + 1;
        const nr = Math.min(7, Math.floor((r / sum) * 8));
        const ng = Math.min(7, Math.floor((g / sum) * 8));
        const nb = Math.min(7, Math.floor((b / sum) * 8));
        chromaHist[nr] += 1;
        chromaHist[8 + ng] += 1;
        chromaHist[16 + nb] += 1;
      }

      // 3x3 grid of 8-bin Sobel edge orientation histograms (72 dims)
      const cells = 3;
      const cellSize = GRID_SIZE / cells;
      const edgeHist = new Float32Array(cells * cells * 8);

      for (let y = 1; y < GRID_SIZE - 1; y++) {
        for (let x = 1; x < GRID_SIZE - 1; x++) {
          const tl = gray[(y - 1) * GRID_SIZE + (x - 1)];
          const tc = gray[(y - 1) * GRID_SIZE + x];
          const tr = gray[(y - 1) * GRID_SIZE + (x + 1)];
          const ml = gray[y * GRID_SIZE + (x - 1)];
          const mr = gray[y * GRID_SIZE + (x + 1)];
          const bl = gray[(y + 1) * GRID_SIZE + (x - 1)];
          const bc = gray[(y + 1) * GRID_SIZE + x];
          const br = gray[(y + 1) * GRID_SIZE + (x + 1)];

          const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const mag = Math.sqrt(gx * gx + gy * gy);

          if (mag > 8) {
            let angle = Math.atan2(gy, gx); // -PI..PI
            if (angle < 0) angle += Math.PI; // unsigned 0..PI
            const bin = Math.min(7, Math.floor((angle / Math.PI) * 8));
            const cx = Math.min(cells - 1, Math.floor(x / cellSize));
            const cy = Math.min(cells - 1, Math.floor(y / cellSize));
            edgeHist[(cy * cells + cx) * 8 + bin] += mag;
          }
        }
      }

      resolve({ gray, edgeHist, chromaHist });
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = dataUrl;
  });
}

function zeroMeanNormalizedCrossCorrelation(
  a: Float32Array,
  b: Float32Array
): number {
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < a.length; i++) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= a.length;
  meanB /= b.length;

  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < a.length; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }

  if (denA === 0 || denB === 0) return 0;
  const corr = num / Math.sqrt(denA * denB); // -1..1
  return Math.max(0, Math.min(1, (corr + 1) / 2));
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return Math.max(0, Math.min(1, dot / Math.sqrt(na * nb)));
}

/**
 * Lighting-invariant on-device image comparison.
 * Combines ZNCC structure (45%), Sobel edge orientation (40%), and normalized chromaticity (15%).
 */
export async function compareImagesDetailed(
  referenceDataUrl: string,
  capturedDataUrl: string
): Promise<ImageMatchResult> {
  const [f1, f2] = await Promise.all([
    extractFeatures(referenceDataUrl),
    extractFeatures(capturedDataUrl),
  ]);

  const structure = zeroMeanNormalizedCrossCorrelation(f1.gray, f2.gray);
  const edges = cosineSimilarity(f1.edgeHist, f2.edgeHist);
  const color = cosineSimilarity(f1.chromaHist, f2.chromaHist);

  const overall = Math.max(
    0,
    Math.min(1, structure * 0.45 + edges * 0.4 + color * 0.15)
  );

  return { overall, structure, edges, color };
}

export async function compareImages(
  referenceDataUrl: string,
  capturedDataUrl: string
): Promise<number> {
  const result = await compareImagesDetailed(referenceDataUrl, capturedDataUrl);
  return result.overall;
}
