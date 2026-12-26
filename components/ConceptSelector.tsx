import React from 'react';
import { sceneOptions } from '../constants';
import { SceneKey } from '../types';

interface SceneSelectorProps {
  selectedScene: SceneKey | '';
  onSceneChange: (value: SceneKey | '') => void;
}

export const SceneSelector: React.FC<SceneSelectorProps> = ({ selectedScene, onSceneChange }) => {
  const scene = selectedScene ? sceneOptions[selectedScene] : null;

  const sceneDetails = scene ? (
    <>
      <p className="mb-2"><strong>Aesthetic Lock:</strong> <span dangerouslySetInnerHTML={{ __html: scene.styleLock.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }}></span></p>
      <p><strong>Pose Focus:</strong></p>
      <ul className="text-sm list-disc pl-5">
        {scene.poseFocus.map((pose, index) => (
          <li key={index}>{pose.split(':')[0]}</li>
        ))}
      </ul>
    </>
  ) : (
    <span className="text-gray-500">Select a scene to see details.</span>
  );

  return (
    <div className="bg-gray-50 p-6 rounded-xl shadow-inner border border-gray-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">2. Choose Photoshoot Scene & Mood</h2>
      
      <label htmlFor="sceneSelect" className="block text-sm font-medium text-gray-700 mb-2">
        Select the Location and Filmic Mood Lock:
      </label>
      <select
        id="sceneSelect"
        value={selectedScene}
        onChange={(e) => onSceneChange(e.target.value as SceneKey | '')}
        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500 focus:border-pink-500 focus:outline-none transition shadow-sm"
      >
        <option value="" disabled>--- Select a dream scene ---</option>
        {Object.entries(sceneOptions).map(([key, value]) => (
          <option key={key} value={key}>{value.description}</option>
        ))}
      </select>

      <label className="block text-sm font-medium text-gray-700 mt-4 mb-2">
        Scene Details (Locked Filter & Mood):
      </label>
      <div className="w-full p-4 border border-gray-300 rounded-lg bg-white text-gray-800 transition shadow-sm font-medium leading-relaxed">
        {sceneDetails}
      </div>
      <p className="text-xs text-gray-500 mt-2">
        This locks the <strong>Filter, Lighting, and Mood</strong> across all 4 randomized poses for <strong>perfect continuity</strong>.
      </p>
    </div>
  );
};
