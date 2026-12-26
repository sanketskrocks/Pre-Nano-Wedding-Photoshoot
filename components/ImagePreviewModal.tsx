
import React, { useEffect, useRef } from 'react';

interface ImagePreviewModalProps {
  imageUrl: string;
  onClose: () => void;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({ imageUrl, onClose }) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Move focus into the dialog so keyboard users land on Close.
    closeButtonRef.current?.focus();
    // Add icon support to the newly mounted component
    if (window.lucide) {
      window.lucide.createIcons();
    }
    
    // Handle escape key to close modal
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    // Hide body scrollbar when modal is open
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      // Restore body scrollbar when modal is closed
      document.body.style.overflow = 'auto';
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image preview. Press Escape to close."
      className="fixed inset-0 bg-black bg-opacity-80 z-50 flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose} // Close on backdrop click
    >
      <button
        type="button"
        ref={closeButtonRef}
        onClick={onClose}
        className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
        aria-label="Close image preview"
      >
        <i data-lucide="x" className="w-8 h-8"></i>
      </button>

      <div 
        className="relative max-w-full max-h-full"
        onClick={(e) => e.stopPropagation()} // Prevent closing when clicking on the image itself
      >
        <img 
          src={imageUrl} 
          alt="Generated photoshoot preview" 
          className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
        />
      </div>
    </div>
  );
};

// Simple fade-in animation for the modal
const style = document.createElement('style');
style.innerHTML = `
@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.animate-fade-in {
  animation: fade-in 0.2s ease-out;
}
`;
document.head.appendChild(style);
