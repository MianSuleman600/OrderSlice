'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { MapPin, X, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

export type LocationState = {
  lat: number;
  lng: number;
  city: string | null;
  area: string | null;
  fullAddress: string | null;
  source: 'gps' | 'ip' | 'manual' | 'profile';
  isApproximate: boolean;
  accuracy: number | null;
  timestamp: number;
  permissionState: 'granted' | 'denied' | 'prompt' | 'unknown';
};

type LocationContextType = {
  location: LocationState | null;
  isLoading: boolean;
  isLocationReady: boolean;
  showPrompt: boolean;
  requestLocation: () => Promise<void>;
  setManualLocation: (loc: Partial<LocationState>) => void;
  clearLocation: () => void;
  setShowPrompt: (show: boolean) => void;
};

const LocationContext = createContext<LocationContextType | undefined>(undefined);

// Utility: Haversine Distance (km)
function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// REAL Reverse Geocoding via BigDataCloud (free, no API key, CORS-enabled)
async function extractPakistanArea(
  lat: number,
  lng: number
): Promise<{ city: string | null; area: string; fullAddress: string }> {
  const coordsFallback = {
    city: null,
    area: 'Current Location',
    fullAddress: `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`,
  };

  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
    );
    if (!res.ok) return coordsFallback;

    const data = await res.json();

    // City: prefer city, then locality, then principalSubdivision
    const city: string | null =
      data.city || data.locality || data.principalSubdivision || null;

    // Area: prefer locality, then city, then most specific administrative entry
    const adminList: Array<{ name?: string }> =
      data?.localityInfo?.administrative || [];
    const mostSpecificAdmin =
      adminList.length > 0 ? adminList[adminList.length - 1]?.name : null;
    const area: string =
      data.locality || data.city || mostSpecificAdmin || '';

    // Full address: "area, city" deduped, falling back to subdivision / coords
    const parts = [area, city].filter(
      (p, i, arr): p is string => Boolean(p) && arr.indexOf(p) === i
    );
    const fullAddress =
      parts.join(', ') || data.principalSubdivision || coordsFallback.fullAddress;

    return {
      city,
      area: area || 'Current Location',
      fullAddress,
    };
  } catch {
    return coordsFallback;
  }
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useCustomer();
  const [location, setLocationState] = useState<LocationState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLocationReady, setIsLocationReady] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const syncLocationToBackend = useCallback(async (loc: LocationState) => {
    if (!isAuthenticated || !user) return;
    
    try {
      await fetch('/api/v1/customer/users/location', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          lat: loc.lat,
          lng: loc.lng,
          city: loc.city,
          area: loc.area,
          fullAddress: loc.fullAddress,
          source: loc.source,
          accuracy: loc.accuracy,
        }),
      });
    } catch (err) {
      console.warn('Failed to sync location to backend:', err);
    }
  }, [isAuthenticated, user]);

  const updateLocation = useCallback((newLoc: LocationState | null) => {
    setLocationState(newLoc);
    if (newLoc) {
      localStorage.setItem('userLocation', JSON.stringify(newLoc));
      syncLocationToBackend(newLoc);
    } else {
      localStorage.removeItem('userLocation');
    }
  }, [syncLocationToBackend]);

  // IP Fallback Logic
  const getIPLocation = async () => {
    try {
      const res = await fetch('https://ipapi.co/json/');
      const data = await res.json();

      // VPN detection - skip if not PK
      if (data.country_code !== 'PK') {
        console.warn('VPN detected — IP location outside Pakistan, discarding');
        toast.error('Could not detect your location — please type your area');
        return false;
      }

      const ipLoc: LocationState = {
        lat: data.latitude,
        lng: data.longitude,
        city: data.city,
        area: data.region,
        fullAddress: `${data.city}, ${data.region}`,
        source: 'ip',
        isApproximate: true,
        accuracy: null,
        timestamp: Date.now(),
        permissionState: 'unknown',
      };
      
      updateLocation(ipLoc);
      toast('Using approximate location — tap to update', { icon: '📍' });
      return true;
    } catch (err) {
      return false;
    }
  };

  // GPS Logic
  const attemptGPS = () => {
    return new Promise<boolean>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          const { city, area, fullAddress } = await extractPakistanArea(latitude, longitude);

          const newLoc: LocationState = {
            lat: latitude,
            lng: longitude,
            city,
            area,
            fullAddress,
            source: 'gps',
            isApproximate: accuracy > 1500, // Handle low-end phone low accuracy
            accuracy,
            timestamp: Date.now(),
            permissionState: 'granted',
          };

          updateLocation(newLoc);

          if (accuracy > 1500) {
            toast.error('Approximate location — tap to refine');
          } else {
            toast.success('Location updated');
          }
          resolve(true);
        },
        async (error) => {
          console.warn('GPS Error:', error);
          // Fall back to IP
          const ipSuccess = await getIPLocation();
          resolve(ipSuccess);
        },
        {
          enableHighAccuracy: false, // Fast, battery-friendly
          timeout: 8000,             // 8s max to prevent infinite hang on cheap phones
          maximumAge: 300000         // Accept 5-min old cached fix
        }
      );
    });
  };

  // Background Staleness Check
  const runStalenessCheck = useCallback((saved: LocationState) => {
    const ageHours = (Date.now() - saved.timestamp) / 3600000;
    if (ageHours < 4) return; // Fresh enough

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const distKm = haversineDistanceKm(
          saved.lat, saved.lng,
          pos.coords.latitude, pos.coords.longitude
        );

        if (distKm > 10) {
          const { city, area, fullAddress } = await extractPakistanArea(pos.coords.latitude, pos.coords.longitude);
          updateLocation({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            city,
            area,
            fullAddress,
            timestamp: Date.now(),
            source: 'gps',
            isApproximate: pos.coords.accuracy > 1500,
            accuracy: pos.coords.accuracy,
            permissionState: 'granted'
          });
          toast('Location automatically updated to your new city', { icon: '📍' });
        }
      },
      null,
      { timeout: 5000, enableHighAccuracy: false }
    );
  }, [updateLocation]);

  // Main Boot Sequence
  const initLocation = useCallback(async () => {
    setIsLocationReady(false);
    
    // Layer 1: Try Local Storage
    const cached = localStorage.getItem('userLocation');
    if (cached) {
      const parsed = JSON.parse(cached) as LocationState;
      setLocationState(parsed);
      setIsLocationReady(true);
      runStalenessCheck(parsed);
      return;
    }

    // Layer 2: Try Backend Profile
    if (isAuthenticated && user) {
      try {
        const profileRes = await fetch('/api/v1/customer/users/location', {
          credentials: 'include',
        });
        if (profileRes.ok) {
          const { data } = await profileRes.json();
          if (data?.lastKnownLat && data?.lastKnownLng) {
            updateLocation({
              lat: Number(data.lastKnownLat),
              lng: Number(data.lastKnownLng),
              city: data.lastKnownCity,
              area: data.lastKnownArea,
              fullAddress: data.lastKnownArea || data.lastKnownCity,
              source: 'profile',
              isApproximate: false,
              accuracy: data.lastLocationAccuracy,
              timestamp: data.lastLocationAt ? new Date(data.lastLocationAt).getTime() : Date.now(),
              permissionState: 'unknown'
            });
            setIsLocationReady(true);
            return;
          }
        }
      } catch (err) {
        console.warn('Failed to fetch profile location:', err);
      }
    }

    // Layer 3: Both Empty -> Show Popup
    setIsLocationReady(true);
    // Don't show if user previously skipped explicitly
    if (!localStorage.getItem('os_location_prompt_dismissed')) {
      const timer = setTimeout(() => setShowPrompt(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [runStalenessCheck, updateLocation, isAuthenticated, user]);

  // Initial SSR Guard & Boot
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!navigator.geolocation) {
      // Geolocation unavailable (HTTP or old browser)
      setIsLocationReady(true);
      return;
    }
    initLocation();
  }, [initLocation]);

  // Cross-Tab Synchronization
  useEffect(() => {
    function onStorageChange(event: StorageEvent) {
      if (event.key === 'userLocation') {
        if (event.newValue) setLocationState(JSON.parse(event.newValue));
        else setLocationState(null);
      }
    }
    window.addEventListener('storage', onStorageChange);
    return () => window.removeEventListener('storage', onStorageChange);
  }, []);

  // Public Actions
  const requestLocation = async () => {
    setIsLoading(true);

    if (navigator.permissions) {
      try {
        const perm = await navigator.permissions.query({ name: 'geolocation' });
        
        if (perm.state === 'denied') {
          toast.error('Location blocked. Please type your area manually.', { duration: 4000 });
          setShowPrompt(false);
          setIsLoading(false);
          return;
        }
      } catch (e) {
        // Permissions API might fail on some browsers, proceed to try GPS
      }
    }

    await attemptGPS();
    setShowPrompt(false);
    setIsLoading(false);
  };

  const setManualLocation = (partial: Partial<LocationState>) => {
    const newLoc: LocationState = {
      lat: partial.lat || 0,
      lng: partial.lng || 0,
      city: partial.city || 'Unknown',
      area: partial.area || 'Unknown',
      fullAddress: partial.fullAddress || 'Unknown',
      source: 'manual',
      isApproximate: false,
      accuracy: null,
      timestamp: Date.now(),
      permissionState: location?.permissionState || 'unknown',
      ...partial,
    };
    updateLocation(newLoc);
  };

  const clearLocation = () => {
    updateLocation(null);
    localStorage.removeItem('os_location_prompt_dismissed');
  };

  const dismissPrompt = () => {
    setShowPrompt(false);
    localStorage.setItem('os_location_prompt_dismissed', 'true');
  };

  return (
    <LocationContext.Provider value={{ 
      location, 
      isLoading, 
      isLocationReady, 
      showPrompt, 
      requestLocation, 
      setManualLocation, 
      clearLocation, 
      setShowPrompt 
    }}>
      {children}
      
      {/* Global Location Prompt Modal */}
      <AnimatePresence>
        {showPrompt && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-card w-full max-w-sm rounded-[24px] shadow-2xl border border-border/50 p-6 relative"
            >
              <button 
                onClick={dismissPrompt} 
                className="absolute top-4 right-4 text-muted-foreground hover:text-foreground bg-muted/50 p-1.5 rounded-full transition-colors"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
              
              <div className="bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mb-5 mx-auto text-primary">
                <MapPin className="h-8 w-8" />
              </div>
              
              <h2 className="text-[20px] font-bold text-center text-foreground mb-2">Allow Location Access</h2>
              <p className="text-[14px] text-muted-foreground text-center mb-6">
                To find the best restaurants and fastest delivery near you, OrderSlice needs your exact location.
              </p>
              
              <div className="flex flex-col gap-3">
                <button 
                  onClick={requestLocation}
                  disabled={isLoading}
                  className="w-full bg-primary text-primary-foreground font-bold py-3.5 rounded-[16px] text-[15px] hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
                >
                  {isLoading ? 'Getting location...' : 'Share Current Location'}
                </button>
                <button 
                  onClick={dismissPrompt}
                  className="w-full bg-muted/50 text-foreground font-semibold py-3.5 rounded-[16px] text-[15px] hover:bg-muted transition-colors"
                >
                  Enter Address Manually
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
}
