import React from 'react';
import { GeneratedImage } from '../types';
import { frameDownloadName } from '../lib/filenames';
import { triggerDownload } from '../lib/download';
import { Icon } from './Icon';

interface ImageCardProps {
  image: GeneratedImage;
  onRegenerate: (id: number) => void;
  onPreview: (url: string) => void;
  isGenerating: boolean;
}

/** Gallery frame: media first, hover actions, shimmer while generating. */
export const ImageCard: React.FC<ImageCardProps> = ({ image, onRegenerate, onPreview, isGenerating }) => {
  const [indexLabel, ...rest] = image.title.split('. ');
  const caption = rest.join('. ') || image.title;
  return (
    <figure className="frame" style={{ margin: 0 }}>
      <div className="frame-media">
        <span className="frame-index">FRAME {indexLabel}</span>
        {image.status === 'loading' && (
          <>
            <div className="shimmer" aria-hidden="true" />
            <div className="gen-state">
              <span className="gen-ring" aria-hidden="true" />
              <span className="gen-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={image.progress ?? 5} aria-label={`Frame ${indexLabel} progress`}>
                <i style={{ width: `${Math.min(100, Math.max(4, image.progress ?? 5))}%` }} />
              </span>
              <span className="gen-pct">{image.progress ?? 5}%</span>
              <p className="gen-text" aria-live="polite" style={{ margin: 0 }}>
                {image.statusText ?? 'Generating…'}
              </p>
            </div>
          </>
        )}
        {image.status === 'error' && (
          <div className="gen-state error-state">
            <p>{image.error ?? 'Generation failed.'}</p>
            <button
              type="button"
              className="btn"
              onClick={() => onRegenerate(image.id)}
              aria-label={`Retry frame: ${image.title}`}
              disabled={isGenerating}
            >
              <Icon name="rotate-ccw" size={14} /> Retry frame
            </button>
          </div>
        )}
        {image.url && image.status === 'success' && (
          <>
            <button
              type="button"
              className="frame-open"
              onClick={() => onPreview(image.url!)}
              aria-label={`Preview frame: ${image.title}`}
            >
              <img src={image.url} alt={image.title} loading="lazy" />
            </button>
            <div className="frame-actions">
              <button
                type="button"
                onClick={() => triggerDownload(image.url!, frameDownloadName(image.title))}
                aria-label={`Download frame: ${image.title}`}
                disabled={isGenerating}
              >
                <Icon name="download" size={13} /> Download
              </button>
              <button
                type="button"
                onClick={() => onRegenerate(image.id)}
                aria-label={`Generate another frame instead of: ${image.title}`}
                disabled={isGenerating}
              >
                <Icon name="rotate-ccw" size={13} /> Another frame
              </button>
            </div>
          </>
        )}
      </div>
      <figcaption className="frame-caption">
        <strong>{indexLabel}.</strong> {caption}
      </figcaption>
    </figure>
  );
};
