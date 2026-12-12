import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  compact?: boolean;
  className?: string;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  compact = false,
  className = '',
}) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <span
      title="Нет интернета — одиночная игра и оффлайн-режим PWA работают"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-950/80 backdrop-blur-md border border-amber-600/45 text-amber-300 text-[11px] font-semibold shrink-0 ${className}`}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className={compact ? 'hidden md:inline' : ''}>
        Оффлайн-режим
      </span>
    </span>
  );
};
