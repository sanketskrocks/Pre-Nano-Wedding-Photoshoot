import React, { useState, useEffect } from 'react';
import { Message } from '../types';

interface MessageBoxProps {
  message: string;
  type: Message['type'];
  onDismiss: () => void;
}

/** Bottom toast, modern-generator style; auto-dismisses, longer for errors. */
export const MessageBox: React.FC<MessageBoxProps> = ({ message, type, onDismiss }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const show = requestAnimationFrame(() => setVisible(true));
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onDismiss, 300);
    }, type === 'error' ? 5200 : 3200);
    return () => { cancelAnimationFrame(show); clearTimeout(timer); };
  }, [message, type, onDismiss]);

  return (
    <div className={`toast ${type}${visible ? ' show' : ''}`} role="alert" aria-live="polite">
      {message}
    </div>
  );
};
