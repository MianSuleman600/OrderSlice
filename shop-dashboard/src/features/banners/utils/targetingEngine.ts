// src/features/banners/utils/targetingEngine.ts
import { Banner, DayOfWeek } from '../types';
import { getCurrentDay, isScheduledForToday } from './dateHelpers';

export const shouldShowBanner = (banner: Banner): boolean => {
  if (!banner.isActive) return false;
  if (!isScheduledForToday(banner)) return false;
  
  if (banner.targetDays && banner.targetDays.length > 0) {
    const today = getCurrentDay();
    if (!banner.targetDays.includes(today as DayOfWeek)) {
      return false;
    }
  }
  
  return true;
};

export const filterActiveBanners = (banners: Banner[]): Banner[] => {
  return banners.filter(shouldShowBanner);
};

export const getBannerStatus = (banner: Banner): {
  status: 'active' | 'scheduled' | 'expired' | 'inactive';
  label: string;
  color: string;
} => {
  if (!banner.isActive) {
    return { status: 'inactive', label: 'Inactive', color: 'gray' };
  }
  
  const now = new Date();
  
  if (banner.startDate && new Date(banner.startDate) > now) {
    return { status: 'scheduled', label: 'Scheduled', color: 'blue' };
  }
  
  if (banner.endDate && new Date(banner.endDate) < now) {
    return { status: 'expired', label: 'Expired', color: 'red' };
  }
  
  return { status: 'active', label: 'Active', color: 'green' };
};