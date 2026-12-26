import React from 'react';
import { sceneOptions } from '../constants';
import { SceneKey } from '../types';
import { sceneArt, sceneTitle } from '../lib/sceneArt';
import { Icon } from './Icon';

interface SceneSelectorProps {
  selectedScene: SceneKey | '';
  onSceneChange: (value: SceneKey | '') => void;
}

/** Scene presets as visual cards (CSS art per category), like style
 *  preset rails in modern generators — not a dropdown. */
export const SceneSelector: React.FC<SceneSelectorProps> = ({ selectedScene, onSceneChange }) => {
  const scene = selectedScene ? sceneOptions[selectedScene] : null;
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
                <span className="scene-art" style={{ display: 'block', background: art.background }} aria-hidden="true">
                  <span className="grain" />
                  {selected && (
                    <span className="scene-check">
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
      {scene ? (
        <div className="detail-box" aria-live="polite">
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
