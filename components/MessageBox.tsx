
import React, { useState, useEffect } from 'react';
import { Message } from '../types';

interface MessageBoxProps {
  message: string;
  type: Message['type'];
  onDismiss: () => void;
}

export const MessageBox: React.FC<MessageBoxProps> = ({ message, type, onDismiss }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onDismiss, 300); // Allow time for fade-out animation
    }, 2700);

    return () => clearTimeout(timer);
  }, [message, type, onDismiss]);

  const bgColor = {
    success: 'bg-green-500',
    error: 'bg-red-500',
    info: 'bg-blue-500',
  }[type];

  return (
    <div
      className={`fixed top-4 left-1/2 -translate-x-1/2 p-4 rounded-lg shadow-xl text-white z-50 transition-opacity duration-300 ${bgColor} ${visible ? 'opacity-100' : 'opacity-0'}`}
      role="alert"
      aria-live="polite"
    >
      {message}
    </div>
  );
};
