import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import {
  Camera as CameraIcon,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  Image as ImageIcon,
  Layers,
} from 'lucide-react';
import { PhotoMissionConfig } from '../types/alarm';
import {
  compareImagesDetailed,
  ImageMatchResult,
} from '../services/imageMatch';
import { CameraStreamHandle, startRearCamera } from '../services/qrScanner';
import { loadReferencePhoto } from '../services/photoStore';

interface Props {
  config: PhotoMissionConfig;
  onComplete: () => void;
}

export const PhotoMission: React.FC<Props> = ({ config, onComplete }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const handleRef = useRef<CameraStreamHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [supportsTorch, setSupportsTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [ghostOpacity, setGhostOpacity] = useState(0.42);
  const [resolvedRef, setResolvedRef] = useState<string>('');
  const [captured, setCaptured] = useState<string | null>(null);
  const [result, setResult] = useState<ImageMatchResult | null>(null);
  const [status, setStatus] = useState(
    `Align viewfinder with "${config.targetLabel}" and capture`
  );

  useEffect(() => {
    let active = true;
    loadReferencePhoto(config.referenceImage).then((url) => {
      if (active) setResolvedRef(url);
    });
    return () => {
      active = false;
    };
  }, [config.referenceImage]);

  useEffect(() => {
    let active = true;

    async function initLiveViewfinder() {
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
      } catch {
        setCameraActive(false);
        setStatus(
          `Tap "Take Photo" to match "${config.targetLabel}"`
        );
      }
    }

    initLiveViewfinder();

    return () => {
      active = false;
      handleRef.current?.stop();
      handleRef.current = null;
    };
  }, [config.targetLabel]);

  const toggleTorch = async () => {
    if (!handleRef.current) return;
    const next = await handleRef.current.setTorch(!torchOn);
    setTorchOn(next);
  };

  const evaluatePhoto = async (dataUrl: string) => {
    setCaptured(dataUrl);
    if (!resolvedRef) {
      setStatus('No reference photo was saved — unlocking alarm.');
      setTimeout(onComplete, 400);
      return;
    }

    try {
      const match = await compareImagesDetailed(resolvedRef, dataUrl);
      setResult(match);
      const pct = Math.round(match.overall * 100);
      const reqPct = Math.round(config.similarityThreshold * 100);

      if (match.overall >= config.similarityThreshold) {
        setStatus(`Match verified (${pct}% >= ${reqPct}%)!`);
        Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => undefined);
        setTimeout(onComplete, 450);
      } else {
        setStatus(
          `Score ${pct}% (need ${reqPct}%) — align with ghost overlay and retry.`
        );
      }
    } catch {
      setStatus('Could not compare photo — please try again.');
    }
  };

  const captureFromLiveVideo = async () => {
    const video = videoRef.current;
    if (cameraActive && video && video.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        await evaluatePhoto(canvas.toDataURL('image/jpeg', 0.8));
        return;
      }
    }

    // Fallback to Capacitor Camera or native file input
    try {
      const photo = await Camera.getPhoto({
        quality: 65,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
      });
      if (photo.dataUrl) {
        await evaluatePhoto(photo.dataUrl);
      }
    } catch {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        evaluatePhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="mission-box">
      <div className="mission-badge-pill">
        <ImageIcon size={16} />
        Photo Match (Lighting-Invariant)
      </div>

      {/* Live viewfinder with translucent reference ghost overlay */}
      <div className="camera-frame photo-viewfinder">
        <video ref={videoRef} playsInline muted className="camera-video" />
        {resolvedRef && (
          <img
            src={resolvedRef}
            alt="Ghost alignment overlay"
            className="ghost-overlay"
            style={{ opacity: cameraActive ? ghostOpacity : 0.85 }}
          />
        )}
        {!cameraActive && !resolvedRef && (
          <div className="camera-placeholder">
            <CameraIcon size={28} />
            <span>No Reference Photo</span>
          </div>
        )}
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

      {cameraActive && resolvedRef && (
        <div className="ghost-slider-row">
          <Layers size={14} />
          <span>Overlay</span>
          <input
            type="range"
            min={0}
            max={85}
            value={Math.round(ghostOpacity * 100)}
            onChange={(e) => setGhostOpacity(Number(e.target.value) / 100)}
          />
        </div>
      )}

      {result && (
        <div className="match-breakdown">
          <div className="breakdown-chip">
            <span>Overall</span>
            <strong>{Math.round(result.overall * 100)}%</strong>
          </div>
          <div className="breakdown-chip">
            <span>Structure</span>
            <strong>{Math.round(result.structure * 100)}%</strong>
          </div>
          <div className="breakdown-chip">
            <span>Edges</span>
            <strong>{Math.round(result.edges * 100)}%</strong>
          </div>
          <div className="breakdown-chip">
            <span>Color</span>
            <strong>{Math.round(result.color * 100)}%</strong>
          </div>
        </div>
      )}

      {captured && !cameraActive && (
        <div className="photo-compare-grid">
          <div className="photo-slot">
            <span className="photo-slot-label">Reference</span>
            {resolvedRef ? (
              <img src={resolvedRef} alt="Reference target" />
            ) : (
              <div className="photo-empty">None</div>
            )}
          </div>
          <div className="photo-slot">
            <span className="photo-slot-label">Your Shot</span>
            <img src={captured} alt="Captured shot" />
          </div>
        </div>
      )}

      <p className="mission-hint">{status}</p>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={handleFileChange}
      />

      <button className="primary-btn" onClick={captureFromLiveVideo}>
        <CameraIcon size={18} />
        {cameraActive ? 'Capture & Verify' : 'Take Photo'}
      </button>

      {resolvedRef && (
        <button
          className="secondary-btn"
          onClick={() => evaluatePhoto(resolvedRef)}
        >
          <CheckCircle2 size={15} />
          Simulate Matching Photo
        </button>
      )}
    </div>
  );
};
