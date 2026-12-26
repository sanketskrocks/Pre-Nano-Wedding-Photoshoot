import React, { useState, useCallback } from 'react';
import { Message } from '../types';
import { Spinner } from './Spinner';
import { Icon } from './Icon';

interface ImageUploaderProps {
  onPhotoChange: (photo: Blob | null) => void;
  showMessage: (text: string, type: Message['type']) => void;
  /** In concept/preview modes the photo is optional and never uploaded. */
  optional: boolean;
}

/** Reference-photo card: drop zone empty, cinematic thumb once chosen. */
export const ImageUploader: React.FC<ImageUploaderProps> = ({ onPhotoChange, showMessage, optional }) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const processFile = useCallback(
    (file: File | null) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showMessage('Please upload a valid image file.', 'error');
        return;
      }
      setPreview((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return URL.createObjectURL(file);
      });
      onPhotoChange(file);
    },
    [onPhotoChange, showMessage],
  );

  const removePhoto = () => {
    setPreview((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    onPhotoChange(null);
  };

  return (
    <div>
      <label
        htmlFor="imageUpload"
        className={`uploader${dragging ? ' dragging' : ''}`}
        onDragOver={(e) => e.preventDefault()}
        onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDragging(false); }}
        onDrop={(e) => { e.preventDefault(); setDragging(false); processFile(e.dataTransfer.files?.[0] ?? null); }}
      >
        <input
          type="file"
          id="imageUpload"
          accept="image/*"
          onChange={(event) => processFile(event.target.files?.[0] ?? null)}
          className="sr-only"
          aria-label="Upload a clear photo — the largest, clearest face will be matched"
        />
        {preview ? (
          <>
            <img src={preview} alt="Your uploaded reference" className="ref" />
            <span className="uploader-badge">
              <span className="dot" aria-hidden="true" /> Reference locked · tap to change
            </span>
          </>
        ) : (
          <span className="uploader-empty" style={{ display: 'block' }}>
            <Icon name="image-plus" size={26} />
            <span className="big" style={{ display: 'block' }}>Add your photo</span>
            <span style={{ display: 'block', fontSize: 12.5, marginTop: 3 }}>
              Drop it here or tap to browse — clear, front-facing works best
            </span>
          </span>
        )}
      </label>
      {preview && (
        <p style={{ margin: '9px 0 0' }}>
          <button type="button" className="link-btn" onClick={removePhoto}>
            Remove photo
          </button>
        </p>
      )}
      <p className="hint">
        {optional ? (
          <>Optional in this mode — <strong>your photo is never uploaded</strong> and faces will not match it.</>
        ) : (
          <>The <strong>largest, clearest face</strong> is matched; in a couple photo the partner is AI-generated. Only upload photos of people who agreed to this.</>
        )}
      </p>
    </div>
  );
};
