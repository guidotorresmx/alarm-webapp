import React, { useEffect, useRef, useState } from 'react';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import {
  Camera,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  QrCode,
} from 'lucide-react';
import { QrMissionConfig } from '../types/alarm';
import {
  CameraStreamHandle,
  decodeCodeFromVideo,
  startRearCamera,
} from '../services/qrScanner';

interface Props {
  config: QrMissionConfig;
  onComplete: () => void;
}

export const QrMission: React.FC<Props> = ({ config, onComplete }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<CameraStreamHandle | null>(null);
  const completedRef = useRef(false);

  const [status, setStatus] = useState<string>(
    `Point camera at "${config.targetLabel}"`
  );
  const [cameraActive, setCameraActive] = useState(false);
  const [supportsTorch, setSupportsTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    let scanTimer: number | null = null;
    let active = true;

    async function bootScanner() {
      if (!videoRef.current) return;
      try {
        const handle = await startRearCamera(videoRef.current);
        if (!active) {
          handle.stop();
          return;
        }
        handleRef.current = handle;
        setCameraActive(true);
        setSupportsTorch(handle.supportsTorch);
        setStatus(`Scanning for "${config.targetLabel}" (QR & Barcodes)...`);

        scanTimer = window.setInterval(async () => {
          if (!videoRef.current || !canvasRef.current || !active || completedRef.current) {
            return;
          }
          const raw = await decodeCodeFromVideo(
            videoRef.current,
            canvasRef.current
          );
          if (!raw) return;

          if (raw === config.expectedValue.trim()) {
            completedRef.current = true;
            setStatus('Code matched! Stopping alarm...');
            Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => undefined);
            setTimeout(onComplete, 250);
          } else {
            setStatus(`Scanned "${raw}" — doesn't match target.`);
          }
        }, 250);
      } catch {
        setStatus('Camera unavailable or permission denied — use manual code below.');
      }
    }

    bootScanner();

    return () => {
      active = false;
      if (scanTimer !== null) window.clearInterval(scanTimer);
      handleRef.current?.stop();
      handleRef.current = null;
    };
  }, [config.expectedValue, config.targetLabel, onComplete]);

  const toggleTorch = async () => {
    if (!handleRef.current) return;
    const next = await handleRef.current.setTorch(!torchOn);
    setTorchOn(next);
  };

  const verifyManual = (value: string) => {
    if (value.trim() === config.expectedValue.trim()) {
      completedRef.current = true;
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
        <canvas ref={canvasRef} hidden />
        {!cameraActive && (
          <div className="camera-placeholder">
            <Camera size={28} />
            <span>Camera Preview</span>
          </div>
        )}
        <div className="qr-reticle">
          {cameraActive && <div className="qr-scan-line" />}
        </div>
        {supportsTorch && (
          <button
            type="button"
            className={`torch-btn ${torchOn ? 'active' : ''}`}
            onClick={toggleTorch}
            aria-label="Toggle Flashlight"
          >
            {torchOn ? <Flashlight size={16} /> : <FlashlightOff size={16} />}
          </button>
        )}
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
