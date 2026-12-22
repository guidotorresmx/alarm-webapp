import jsQR from 'jsqr';

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats: string[] }) => {
      detect: (
        source: ImageBitmapSource
      ) => Promise<Array<{ rawValue: string }>>;
    };
  }
}

export interface CameraStreamHandle {
  stream: MediaStream;
  supportsTorch: boolean;
  setTorch: (enabled: boolean) => Promise<boolean>;
  stop: () => void;
}

export async function startRearCamera(
  videoEl: HTMLVideoElement
): Promise<CameraStreamHandle> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API unavailable in this browser');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  });

  videoEl.srcObject = stream;
  await videoEl.play();

  const track = stream.getVideoTracks()[0];
  let supportsTorch = false;
  try {
    const caps = track?.getCapabilities?.() as
      | (MediaTrackCapabilities & { torch?: boolean })
      | undefined;
    supportsTorch = Boolean(caps?.torch);
  } catch {
    supportsTorch = false;
  }

  const setTorch = async (enabled: boolean): Promise<boolean> => {
    if (!track || !supportsTorch) return false;
    try {
      await track.applyConstraints({
        advanced: [{ torch: enabled } as MediaTrackConstraintSet],
      });
      return enabled;
    } catch {
      return false;
    }
  };

  return {
    stream,
    supportsTorch,
    setTorch,
    stop: () => {
      stream.getTracks().forEach((t) => t.stop());
      if (videoEl.srcObject === stream) {
        videoEl.srcObject = null;
      }
    },
  };
}

/**
 * Decodes a QR code or 1D barcode from a live HTMLVideoElement frame.
 * Uses native BarcodeDetector when available (for QR + EAN/UPC/Code128),
 * and falls back to pure-JS jsQR so QR codes work in every browser & WebView.
 */
export async function decodeCodeFromVideo(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): Promise<string | null> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  // 1. Fast native BarcodeDetector (supports QR + 1D barcodes)
  if (window.BarcodeDetector) {
    try {
      const detector = new window.BarcodeDetector({
        formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a', 'upc_e'],
      });
      const codes = await detector.detect(video);
      if (codes.length > 0 && codes[0].rawValue) {
        return codes[0].rawValue.trim();
      }
    } catch {
      // Fall through to jsQR
    }
  }

  // 2. Universal offline jsQR fallback
  const maxWidth = 480;
  const scale = Math.min(1, maxWidth / video.videoWidth);
  canvas.width = Math.floor(video.videoWidth * scale);
  canvas.height = Math.floor(video.videoHeight * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const qr = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'dontInvert',
  });
  return qr?.data ? qr.data.trim() : null;
}
