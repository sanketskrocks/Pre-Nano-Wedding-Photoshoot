import React, { useEffect, useRef } from 'react';
import { Icon } from './Icon';

interface ImagePreviewModalProps {
  imageUrl: string;
  onClose: () => void;
}

/** Full-screen lightbox: blurred backdrop, Escape/backdrop to close. */
export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({ imageUrl, onClose }) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image preview. Press Escape to close."
      className="backdrop lightbox"
      onClick={onClose}
    >
      <button
        type="button"
        ref={closeButtonRef}
        onClick={onClose}
        className="modal-close"
        aria-label="Close image preview"
      >
        <Icon name="x" size={20} />
      </button>
      <img
        src={imageUrl}
        alt="Generated photoshoot preview"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
};
