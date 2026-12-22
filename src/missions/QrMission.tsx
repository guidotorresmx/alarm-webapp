import React, { useEffect, useRef, useState } from 'react';
import { QrCode, Camera, CheckCircle2 } from 'lucide-react';
import { QrMissionConfig } from '../types/alarm';

interface Props {
  config: QrMissionConfig;
  onComplete: () => void;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats: string[] }) => {
      detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
    };
  }
}

export const QrMission: React.FC<Props> = ({ config, onComplete }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<string>(
    `Point camera at "${config.targetLabel}"`
  );
  const [cameraActive, setCameraActive] = useState(false);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let scanTimer: number | null = null;
    let active = true;

    async function startScanner() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('Camera API unavailable in this browser — use manual fallback.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraActive(true);
        }

        if (window.BarcodeDetector) {
          const detector = new window.BarcodeDetector({
            formats: ['qr_code', 'ean_13', 'code_128', 'upc_a'],
          });

          scanTimer = window.setInterval(async () => {
            if (!videoRef.current || !active) return;
            try {
              const codes = await detector.detect(videoRef.current);
              for (const code of codes) {
                if (code.rawValue.trim() === config.expectedValue.trim()) {
                  setStatus('QR Code Matched!');
                  onComplete();
                  return;
                } else if (code.rawValue) {
                  setStatus(`Scanned "${code.rawValue}" — wrong code!`);
                }
              }
            } catch {
              // Frame not ready yet
            }
          }, 350);
        } else {
          setStatus(
            'Camera active. Install @capacitor-mlkit/barcode-scanning on Android for native QR scanning, or enter code below.'
          );
        }
      } catch {
        setStatus('Camera permission denied or unavailable — use manual code below.');
      }
    }

    startScanner();

    return () => {
      active = false;
      if (scanTimer !== null) window.clearInterval(scanTimer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [config.expectedValue, config.targetLabel, onComplete]);

  const verifyManual = (value: string) => {
    if (value.trim() === config.expectedValue.trim()) {
      onComplete();
    } else {
      setStatus(`Code "${value}" does not match target.`);
    }
  };

  return (
    <div className="mission-box">
      <div className="mission-badge-pill">
        <QrCode size={16} />
        QR / Barcode Mission
      </div>
      <div className="camera-frame">
        <video ref={videoRef} playsInline muted className="camera-video" />
        {!cameraActive && (
          <div className="camera-placeholder">
            <Camera size={28} />
            <span>Camera Preview</span>
          </div>
        )}
        <div className="qr-reticle" />
      </div>
      <p className="mission-hint">{status}</p>
      <div className="manual-verify-row">
        <input
          type="text"
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          placeholder={`Target: ${config.expectedValue}`}
          className="text-input"
        />
        <button
          className="primary-btn"
          onClick={() => verifyManual(manualCode)}
        >
          Verify
        </button>
      </div>
      <button
        className="secondary-btn"
        onClick={() => verifyManual(config.expectedValue)}
      >
        <CheckCircle2 size={15} />
        Simulate Correct Scan
      </button>
    </div>
  );
};
