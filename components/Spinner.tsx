
import React from 'react';

export const Spinner: React.FC = () => {
  return (
    <div
      className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"
      style={{
        borderTopColor: 'transparent',
        borderRightColor: 'transparent',
        borderLeftColor: 'white',
        borderBottomColor: 'white'
      }}
    ></div>
  );
};
