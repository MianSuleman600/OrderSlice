// src/features/home/components/ui/StatusBadge.tsx
"use client";

import { 
  MdRadioButtonChecked, 
  MdClose, 
  MdBolt 
} from 'react-icons/md';

interface StatusBadgeProps {
  status: 'OPEN' | 'CLOSED' | 'BUSY';
  size?: 'sm' | 'md' | 'lg';
}

const STATUS_CONFIG = {
  OPEN: {
    color: 'bg-green-500/20',
    border: 'border-green-500/50',
    text: 'text-green-400',
    icon: <MdRadioButtonChecked className="w-4 h-4" />,
    ring: 'ring-green-500/30'
  },
  CLOSED: {
    color: 'bg-red-500/20', 
    border: 'border-red-500/50',
    text: 'text-red-400',
    icon: <MdClose className="w-4 h-4" />,
    ring: 'ring-red-500/30'
  },
  BUSY: {
    color: 'bg-yellow-500/20',
    border: 'border-yellow-500/50', 
    text: 'text-yellow-400',
    icon: <MdBolt className="w-4 h-4 animate-pulse" />,
    ring: 'ring-yellow-500/30 animate-pulse'
  }
};

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
    lg: 'px-4 py-2 text-base'
  };

  return (
    <div className={`
      ${sizeClasses[size]} 
      font-bold uppercase tracking-wider rounded-full border-2 font-mono
      shadow-lg ${config.ring}
      flex items-center gap-1.5
      ${config.color} ${config.border} ${config.text}
      transition-all duration-300 hover:scale-105 active:scale-95
      cursor-default select-none
    `}>
      {config.icon}
      <span>{status}</span>
    </div>
  );
}
