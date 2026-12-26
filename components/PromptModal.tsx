import React, { useEffect, useRef } from 'react';
import { GeneratedImage } from '../types';
import { Icon } from './Icon';

interface PromptModalProps {
  images: GeneratedImage[];
  previewMode: boolean;
  onCopy: (text: string, label: string) => void;
  onClose: () => void;
}

/** Prompt transparency sheet: exact prompt behind every frame, copyable. */
export const PromptModal: React.FC<PromptModalProps> = ({ images, previewMode, onCopy, onClose }) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const withPrompts = images.filter((img) => img.prompt);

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

  const copyAll = () => {
    const text = withPrompts.map((img) => `--- ${img.title} ---\n${img.prompt}`).join('\n\n');
    onCopy(text, 'All prompts');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promptModalTitle"
      className="backdrop"
      onClick={onClose}
    >
      <div className="sheet" style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          ref={closeButtonRef}
          onClick={onClose}
          aria-label="Close prompt viewer"
          className="modal-close"
          style={{ top: 14, right: 14 }}
        >
          <Icon name="x" size={18} />
        </button>
        <h2 id="promptModalTitle">Frame prompts{previewMode ? ' · PREVIEW set' : ''}</h2>
        <p className="sub">
          The exact prompt behind each frame — shot plan, staging, skin and colour
          direction included. Copy one, or all of them.
        </p>
        {withPrompts.length === 0 ? (
          <p className="sub">Generate a set first — prompts will appear here.</p>
        ) : (
          <>
            <button
              type="button"
              className="btn primary"
              onClick={copyAll}
              aria-label="Copy all frame prompts"
              style={{ marginBottom: 20 }}
            >
              Copy all {withPrompts.length} prompts
            </button>
            {withPrompts.map((img) => (
              <section key={img.id} className="prompt-block" aria-label={`Prompt for ${img.title}`}>
                <div className="prompt-head">
                  <h3>{img.title}</h3>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => onCopy(img.prompt!, `Prompt for ${img.title}`)}
                    aria-label={`Copy prompt for ${img.title}`}
                  >
                    Copy
                  </button>
                </div>
                <textarea
                  readOnly
                  value={img.prompt!}
                  rows={7}
                  aria-label={`Prompt text for ${img.title}`}
                />
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
};
