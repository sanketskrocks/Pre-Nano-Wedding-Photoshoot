import React, { useEffect, useRef, useState } from 'react';
import { sceneOptions } from '../constants';
import { SceneKey } from '../types';
import { sceneArt, sceneReference, sceneTitle } from '../lib/sceneArt';
import { Icon } from './Icon';

interface SceneSelectorProps {
  selectedScene: SceneKey | '';
  onSceneChange: (value: SceneKey | '') => void;
}

/** Scene presets as visual cards with a real AI-generated sample
 *  reference thumbnail per scene (labelled "Sample preview", gradient
 *  fallback if the image fails), like style preset rails in modern
 *  generators — so users see the result they are choosing. */
/**
 * One embedded sample-preview thumbnail. The image module (base64 JPEG
 * chunk) is dynamically imported only when the card nears the viewport,
 * so the preset rail lazy-loads and the initial bundle stays light.
 * Until then — or if loading fails — the card's CSS gradient shows.
 */
const SceneThumb: React.FC<{ sceneKey: SceneKey; className: string }> = ({ sceneKey, className }) => {
  const [src, setSrc] = useState<string | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void sceneReference(sceneKey).then((uri) => {
        if (!cancelled && uri) setSrc(uri);
      });
    };
    const anchor = anchorRef.current;
    if (!anchor || typeof IntersectionObserver === 'undefined') {
      load();
      return () => {
        cancelled = true;
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          load();
        }
      },
      { rootMargin: '240px' },
    );
    observer.observe(anchor);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [sceneKey]);

  if (!src)
    return (
      <span
        ref={anchorRef}
        aria-hidden="true"
        style={{ position: 'absolute', inset: 0, display: 'block' }}
      />
    );
  return (
    <img
      className={className}
      src={src}
      alt={`Sample preview of the ${sceneTitle(sceneOptions[sceneKey].description)} scene preset`}
      decoding="async"
      width={480}
      height={360}
      onError={() => setSrc(null)}
    />
  );
};

export const SceneSelector: React.FC<SceneSelectorProps> = ({ selectedScene, onSceneChange }) => {
  const scene = selectedScene ? sceneOptions[selectedScene] : null;

  const referenceImg = (key: SceneKey, className: string) => (
    <SceneThumb sceneKey={key} className={className} />
  );

  return (
    <div>
      <div className="scene-grid" role="group" aria-label="Choose a photoshoot scene preset">
        {(Object.entries(sceneOptions) as Array<[SceneKey, (typeof sceneOptions)[SceneKey]]>).map(
          ([key, value]) => {
            const selected = selectedScene === key;
            const art = sceneArt(key);
            return (
              <button
                key={key}
                type="button"
                className="scene-card"
                aria-pressed={selected}
                aria-label={`Scene preset: ${value.description}`}
                onClick={() => onSceneChange(key)}
              >
                <span className="scene-art" style={{ display: 'block', background: art.background }}>
                  {referenceImg(key, 'scene-thumb')}
                  <span className="grain" aria-hidden="true" />
                  <span className="scene-sample" aria-hidden="true">
                    Sample preview
                  </span>
                  {selected && (
                    <span className="scene-check" aria-hidden="true">
                      <Icon name="check" size={12} />
                    </span>
                  )}
                </span>
                <span className="scene-meta" style={{ display: 'block' }}>
                  <span className="scene-title" style={{ display: 'block' }}>
                    {sceneTitle(value.description)}
                  </span>
                  <span className="scene-cat" style={{ display: 'block' }}>
                    {art.category}
                  </span>
                </span>
              </button>
            );
          },
        )}
      </div>
      {scene && selectedScene ? (
        <div className="detail-box" aria-live="polite">
          <span
            className="detail-preview"
            style={{ display: 'block', background: sceneArt(selectedScene).background }}
          >
            {referenceImg(selectedScene, 'detail-thumb')}
            <span className="scene-sample" aria-hidden="true">
              Sample preview — indicative, your frames use your photo
            </span>
          </span>
          <strong>{scene.description}.</strong> {scene.styleLock.replace(/\*\*/g, '')}
          <div className="pose-chips" aria-label="Pose directions in this set">
            {scene.poseFocus.map((pose) => (
              <span key={pose} className="pose-chip">
                {pose.split(',')[0]}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="hint">Pick a preset — light, mood and colour stay locked across all 4 frames.</p>
      )}
    </div>
  );
};
