import React from 'react';

export const Header: React.FC = () => {
  return (
    <header className="text-center mb-10">
      <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
        <span className="font-light text-gray-500">Pre</span>
        <span className="font-extrabold text-pink-600 tracking-tight"> Nano-Wedding </span>
        <span className="font-light text-gray-500">Photoshoot</span>
      </h1>
      <p className="text-gray-500 max-w-2xl mx-auto">
        Upload <strong>one primary facial reference photo</strong> for consistent characters. Select a <strong>Scene</strong> and an <strong>Outfit</strong> to generate 4 <strong>randomized, candid poses</strong>.
      </p>
    </header>
  );
};