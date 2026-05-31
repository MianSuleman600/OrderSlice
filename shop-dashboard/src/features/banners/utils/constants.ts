// src/features/banners/utils/constants.ts
import { WiDaySunny, WiRain, WiHot, WiSnow } from 'react-icons/wi';
import { FaUsers, FaUserPlus, FaUserCheck, FaCrown } from 'react-icons/fa';
import { MdLink, MdLinkOff, MdRestaurantMenu, MdCategory } from 'react-icons/md';

// --- NEW CONFIGURATION SETTINGS ---
export const BANNER_CONFIG = {
  MAX_ACTIVE_COUNT: 3, // Only 3 banners show on the website
  PRIORITY_MIN: 1,     // 1 is top priority
  PRIORITY_MAX: 10,    // Lower priority
};

export const BANNER_IMAGE_CONSTRAINTS = {
  maxSize: 5 * 1024 * 1024, // 5MB
  acceptedFormats: ['image/jpeg', 'image/png', 'image/webp'],
  acceptedMimeTypes: 'image/jpeg,image/png,image/webp',
  recommendedSize: {
    width: 1920,
    height: 600,
  },
  aspectRatio: '16:5',
  minWidth: 1200,
  minHeight: 400,
};

export const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'wednesday', label: 'Wednesday' },
  { value: 'thursday', label: 'Thursday' },
  { value: 'friday', label: 'Friday' },
  { value: 'saturday', label: 'Saturday' },
  { value: 'sunday', label: 'Sunday' },
] as const;

export const WEATHER_CONDITIONS = [
  { 
    value: 'rainy', 
    label: 'Rainy', 
    description: 'Show during rainy weather',
    icon: WiRain 
  },
  { 
    value: 'sunny', 
    label: 'Sunny', 
    description: 'Show during sunny weather',
    icon: WiDaySunny 
  },
  { 
    value: 'hot', 
    label: 'Hot', 
    description: 'Show during hot weather (>30°C)',
    icon: WiHot 
  },
  { 
    value: 'cold', 
    label: 'Cold', 
    description: 'Show during cold weather (<15°C)',
    icon: WiSnow 
  },
] as const;

export const CUSTOMER_TYPES = [
  { 
    value: 'all', 
    label: 'All Customers', 
    description: 'Show to everyone',
    icon: FaUsers 
  },
  { 
    value: 'new', 
    label: 'New Customers', 
    description: 'First time visitors',
    icon: FaUserPlus 
  },
  { 
    value: 'returning', 
    label: 'Returning Customers', 
    description: 'Previous customers',
    icon: FaUserCheck 
  },
  { 
    value: 'vip', 
    label: 'VIP Customers', 
    description: 'High-value customers',
    icon: FaCrown 
  },
] as const;

export const LINK_TYPES = [
  { 
    value: 'none', 
    label: 'No Link', 
    description: 'Display only',
    icon: MdLinkOff 
  },
  { 
    value: 'menu_item', 
    label: 'Menu Item', 
    description: 'Link to specific item',
    icon: MdRestaurantMenu 
  },
  { 
    value: 'category', 
    label: 'Category', 
    description: 'Link to category page',
    icon: MdCategory 
  },
  { 
    value: 'external', 
    label: 'External URL', 
    description: 'Link to external website',
    icon: MdLink 
  },
] as const;

// --- PRIORITY OPTIONS FOR SELECT INPUT ---
export const PRIORITY_OPTIONS = Array.from(
  { length: BANNER_CONFIG.PRIORITY_MAX }, 
  (_, i) => ({
    value: (i + 1).toString(),
    label: `Priority ${i + 1} ${i === 0 ? '(Highest)' : ''}`,
  })
);