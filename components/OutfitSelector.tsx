import React from 'react';
import { outfitOptions } from '../constants';
import { OutfitKey } from '../types';

interface OutfitSelectorProps {
  selectedOutfit: OutfitKey | '';
  onOutfitChange: (value: OutfitKey | '') => void;
}

export const OutfitSelector: React.FC<OutfitSelectorProps> = ({ selectedOutfit, onOutfitChange }) => {
  const outfit = selectedOutfit ? outfitOptions[selectedOutfit] : null;

  const outfitDetails = outfit ? (
    <p dangerouslySetInnerHTML={{ __html: outfit.description.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }}></p>
  ) : (
    <span className="text-gray-500">Select an outfit to see details.</span>
  );

  return (
    <div className="bg-gray-50 p-6 rounded-xl shadow-inner border border-gray-200">
      <h2 className="text-xl font-semibold text-gray-800 mb-4">3. Choose High-Fashion Outfit</h2>
      
      <label htmlFor="outfitSelect" className="block text-sm font-medium text-gray-700 mb-2">
        Select the Outfit (Will be locked for all 4 poses):
      </label>
      <select
        id="outfitSelect"
        value={selectedOutfit}
        onChange={(e) => onOutfitChange(e.target.value as OutfitKey | '')}
        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500 focus:border-pink-500 focus:outline-none transition shadow-sm"
      >
        <option value="" disabled>--- Select an outfit style ---</option>
        {Object.entries(outfitOptions).map(([key, value]) => (
          <option key={key} value={key}>{value.name}</option>
        ))}
      </select>

      <label className="block text-sm font-medium text-gray-700 mt-4 mb-2">
        Outfit Details:
      </label>
      <div className="w-full p-4 border border-gray-300 rounded-lg bg-white text-gray-800 transition shadow-sm font-medium leading-relaxed">
        {outfitDetails}
      </div>
       <p className="text-xs text-gray-500 mt-2">
        The selected outfit will be generated and kept <strong>perfectly identical</strong> in all four images.
      </p>
    </div>
  );
};
