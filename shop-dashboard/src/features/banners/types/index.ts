import type { ImageData } from '@/src/components/media/AppImage';

// src/features/banners/types/index.ts

export interface Banner {
  id: string;
  shopId: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  image?: ImageData;
  imageAssetId?: string | null;
  
  linkType: BannerLinkType;
  linkId?: string;
  externalUrl?: string;
  
  isActive: boolean;
  priority: number; // Added: For sorting the carousel
  
  // Targeting
  targetDays?: DayOfWeek[];
  targetWeather?: WeatherCondition[];
  targetCustomerType?: CustomerType[];
  
  // Scheduling
  startDate?: string;
  endDate?: string;
  
  // Countdown
  hasCountdown: boolean;
  countdownEnd?: string;
  
  // Analytics
  viewCount: number;
  clickCount: number;
  
  createdAt: string;
  updatedAt: string;
}

export type BannerLinkType = 'menu_item' | 'category' | 'external' | 'none';

export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export type WeatherCondition = 'rainy' | 'sunny' | 'hot' | 'cold';

export type CustomerType = 'all' | 'new' | 'returning' | 'vip';