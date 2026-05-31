// src/features/home/hooks/useShopStatus.ts
"use client";

import { useState, useEffect, useCallback, useMemo } from 'react';
import { shopStatusService } from '../services/shopStatusService';

type StatusType = 'OPEN' | 'BUSY' | 'CLOSED';



export function useShopStatus() {
  // 🔍 STATES
  const [status, setStatus] = useState<StatusType>('OPEN');
  const [pendingOrders, setPendingOrders] = useState(0);
  const [isPending, setIsPending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // 🔍 COMPUTED VALUES
  const canClose = useMemo(() => pendingOrders === 0, [pendingOrders]);

  // 🔍 DEBUG LOGGING
  useEffect(() => {
    console.log('🏪 ShopStatus Hook Debug:', { 
      status, 
      pendingOrders, 
      canClose, 
      isPending, 
      isLoading 
    });
  }, [status, pendingOrders, canClose, isPending, isLoading]);

  // 🔍 FETCH STATUS
  const fetchStatus = useCallback(async () => {
    console.log('📡 Fetching shop status...');
    setIsLoading(true);
    try {
      const data = await shopStatusService.getStatus();
      console.log('✅ Fetched data:', data);

      // 🔍 MAP boolean response to string status
      const mappedStatus: StatusType = data.isOpen 
        ? 'OPEN' 
        : data.isBusy 
        ? 'BUSY' 
        : 'CLOSED';

      setStatus(mappedStatus);
      setPendingOrders(data.pendingOrders);
      console.log('🔄 Mapped status:', mappedStatus);
    } catch (error) {
      console.error('❌ Fetch error:', error);
      setStatus('CLOSED'); // fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 🔍 TOGGLE STATUS
  const toggleStatus = useCallback(async (newStatus: StatusType) => {
    console.log('🔄 TOGGLE CALLED:', newStatus, { canClose, pendingOrders });
    
    if (newStatus === 'CLOSED' && !canClose) {
      console.error('🚫 Cannot close: pending orders exist');
      alert('Cannot close shop with pending orders!');
      return;
    }

    setIsPending(true);
    try {
      console.log('📤 Calling updateStatus...');
      const result = await shopStatusService.updateStatus(newStatus);
      console.log('✅ Update result:', result);

      // 🔍 CRITICAL: Map boolean response back to string status
      const mappedStatus: StatusType = result.isOpen 
        ? 'OPEN' 
        : result.isBusy 
        ? 'BUSY' 
        : 'CLOSED';

      // 🔥 THIS WAS MISSING - Update local state!
      setStatus(mappedStatus);
      setPendingOrders(result.pendingOrders);
      
      console.log('✅ Status updated to:', mappedStatus);
    } catch (error) {
      // ✅ Type-safe error handling
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('❌ Toggle error:', errorMessage);
      alert(`Failed to update status: ${errorMessage}`);
    } finally {
      setIsPending(false);
    }
  }, [canClose, pendingOrders]);

  // 🔍 AUTO-REFRESH every 30s
  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return {
    status,
    pendingOrders,
    toggleStatus,
    isPending,
    isLoading,
    canClose,
  };
}
