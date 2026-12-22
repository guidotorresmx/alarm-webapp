import React, { useRef, useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Camera as CameraIcon, CheckCircle2, Image as ImageIcon } from 'lucide-react';
import { PhotoMissionConfig } from '../types/alarm';
import { compareImages } from '../services/imageMatch';

interface Props {
  config: PhotoMissionConfig;
  onComplete: () => void;
}

export const PhotoMission: React.FC<Props> = ({ config, onComplete }) => {
  const [captured, setCaptured] = useState<string | null>(null);
  const [similarity, setSimilarity] = useState<number | null>(null);
  const [status, setStatus] = useState(
    `Take a photo matching "${config.targetLabel}"`
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const evaluatePhoto = async (dataUrl: string) => {
    setCaptured(dataUrl);
    if (!config.referenceImage) {
      setStatus('No reference photo was saved — unlocking alarm.');
      setTimeout(onComplete, 400);
      return;
    }

    try {
      const score = await compareImages(config.referenceImage, dataUrl);
      setSimilarity(score);
      const pct = Math.round(score * 100);
      const reqPct = Math.round(config.similarityThreshold * 100);

      if (score >= config.similarityThreshold) {
        setStatus(`Match verified (${pct}% >= ${reqPct}%)!`);
        setTimeout(onComplete, 450);
      } else {
        setStatus(
          `Similarity ${pct}% is below ${reqPct}% — align with "${config.targetLabel}" and retry.`
        );
      }
    } catch {
      setStatus('Could not compare photo — please try again.');
    }
  };

  const handleSnap = async () => {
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
      // Fallback to native file/camera input on web browsers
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
        Photo Match Mission
      </div>

      <div className="photo-compare-grid">
        <div className="photo-slot">
          <span className="photo-slot-label">Reference</span>
          {config.referenceImage ? (
            <img src={config.referenceImage} alt="Reference target" />
          ) : (
            <div className="photo-empty">No reference</div>
          )}
        </div>
        <div className="photo-slot">
          <span className="photo-slot-label">Your Shot</span>
          {captured ? (
            <img src={captured} alt="Captured shot" />
          ) : (
            <div className="photo-empty">Waiting...</div>
          )}
        </div>
      </div>

      {similarity !== null && (
        <div className="similarity-meter">
          Match Score: <strong>{Math.round(similarity * 100)}%</strong> (Need{' '}
          {Math.round(config.similarityThreshold * 100)}%)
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

      <button className="primary-btn" onClick={handleSnap}>
        <CameraIcon size={18} />
        Take Photo
      </button>

      {config.referenceImage && (
        <button
          className="secondary-btn"
          onClick={() => evaluatePhoto(config.referenceImage)}
        >
          <CheckCircle2 size={15} />
          Simulate Matching Photo
        </button>
      )}
    </div>
  );
};
