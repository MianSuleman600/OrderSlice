// src/features/menu/utils/constants.ts
export const IMAGE_CONSTRAINTS = {
  maxSize: 5 * 1024 * 1024, // 5MB
  acceptedFormats: ['image/jpeg', 'image/png', 'image/webp'],
  acceptedMimeTypes: 'image/jpeg,image/png,image/webp',
  recommendedSize: {
    width: 800,
    height: 800,
  },
};

export const API_ENDPOINTS = {
  categories: '/categories',
  menuItems: '/menu-items',
  upload: '/upload/image',
};

export const QUERY_KEYS = {
  categories: 'categories',
  menuItems: 'menu-items',
  category: 'category',
  menuItem: 'menu-item',
};
