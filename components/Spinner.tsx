import React from 'react';

export const Spinner: React.FC<{ light?: boolean }> = ({ light }) => (
  <span role="status" aria-label="Loading" className={`spinner${light ? ' light' : ''}`} />
);
