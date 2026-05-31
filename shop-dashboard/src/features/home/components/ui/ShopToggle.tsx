// src/features/home/components/ui/ShopToggle.tsx
"use client";

import { 
  MdToggleOn, 
  MdToggleOff, 
  MdBolt 
} from 'react-icons/md';
import { LoadingSpinner } from '@/components/ui/loading';

interface ShopToggleProps {
  status: 'OPEN' | 'CLOSED' | 'BUSY';
  pendingOrders: number;
  onToggle: (newStatus: 'OPEN' | 'CLOSED' | 'BUSY') => void;
  isPending?: boolean;
}

const NEXT_STATUS_MAP: Record<ShopToggleProps['status'], ShopToggleProps['status']> = {
  OPEN: 'BUSY',
  BUSY: 'CLOSED', 
  CLOSED: 'OPEN'
};

export function ShopToggle({ 
  status, 
  pendingOrders, 
  onToggle, 
  isPending = false 
}: ShopToggleProps) {
  const nextStatus = NEXT_STATUS_MAP[status];
  const canClose = pendingOrders === 0 || nextStatus !== 'CLOSED';
  const isDisabled = isPending || (!canClose && nextStatus === 'CLOSED');

  const getToggleIcon = () => {
    if (status === 'OPEN') return <MdToggleOn className="w-5 h-5" />;
    if (status === 'BUSY') return <MdBolt className="w-5 h-5 animate-pulse" />;
    return <MdToggleOff className="w-5 h-5" />;
  };

  return (
    <div className="relative group">
      {/* Warning Badge (Pending Orders) */}
      {!canClose && nextStatus === 'CLOSED' && (
        <div className="absolute -top-2 -right-2 z-10">
          <div className="w-5 h-5 bg-amber-500/90 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse border-2 border-amber-400/50 shadow-lg">
            !
          </div>
        </div>
      )}

      <button
        onClick={() => !isDisabled && onToggle(nextStatus)}
        disabled={isDisabled}
        className={`
          relative flex items-center gap-2 px-4 py-2.5
          bg-linear-to-r from-slate-700/50 to-slate-800/50
          border-2 border-slate-600/50 hover:border-red-500/40
          rounded-xl font-bold text-sm uppercase tracking-wider
          shadow-lg backdrop-blur-xl
          transition-all duration-300 hover:scale-105 active:scale-95
          ${isPending && 'animate-pulse'}
          ${isDisabled 
            ? 'opacity-60 cursor-not-allowed' 
            : 'hover:from-red-500/10 hover:to-red-400/10 hover:shadow-red/20 hover:shadow-lg text-white/90 hover:text-red-300'
          }
        `}
        title={
          isDisabled 
            ? `Cannot close shop (${pendingOrders} pending orders)` 
            : `Switch to ${nextStatus}`
        }
      >
        {/* Toggle Icon */}
        <span className={`
          transition-all duration-300 ${isDisabled ? 'text-slate-400' : 'group-hover:scale-110'}
        `}>
          {getToggleIcon()}
        </span>

        {/* Status Text */}
        <span>{status}</span>

        {/* Loading Spinner */}
        {isPending && (
          <LoadingSpinner size="sm" className="ml-1 h-4 w-4" />
        )}
      </button>

      {/* Tooltip (Pending Orders Warning) */}
      {!canClose && nextStatus === 'CLOSED' && (
        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2
          bg-amber-500/90 backdrop-blur-xl border border-amber-400/50
          text-white text-xs font-bold rounded-xl shadow-2xl opacity-0 group-hover:opacity-100
          transition-all duration-200 whitespace-nowrap z-20 pointer-events-none
          before:content-[''] before:absolute before:top-full before:left-1/2 before:-translate-x-1/2
          before:border-4 before:border-transparent before:border-t-amber-500/90"
        >
          {pendingOrders} pending orders
        </div>
      )}
    </div>
  );
}
