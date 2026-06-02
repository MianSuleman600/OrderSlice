import type { MenuCategory, MenuItemData } from '@/features/shops/api/shopApi';

export type ItemDetailContent = {
  imageUrl?: string | null;
  benefits?: string[];
  relatedItemIds?: string[];
};

const ITEM_DETAIL_CONTENT: Record<string, ItemDetailContent> = {
  'smash-combo-1': {
    imageUrl:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDSNkoQnX0KeQ0w8gaKmEXO1eZ8FsRPfiKEqNo0lRofyN-UIrR20EmSMCfUpfJAm_V6jrezLD_cgw5Hlet-4d39ynnOVpAm0Lj3mjvCcEdm5EZGle9xDNKwDUS4AkmqjE_WbtAECerJyDeUQmNaBZNoYk8oztaWpPw6XfODOKhMtG9LepsBf8hiOQyRPNoXmpsSNiwBURU-UCquEFuZJGgQPCTo9NHb6LzJMZPAWnUSLBiEQ_nPxlgKIc8xlQcxYDnm0cGmZwImaY0t',
    benefits: ['Crispy smashed edges', 'Toasted brioche bun', 'House burger sauce'],
    relatedItemIds: ['smash-combo-2', 'smash-side-1', 'smash-shake-1'],
  },
  'smash-combo-2': {
    benefits: ['Pepper jack melt', 'Chipotle mayo', 'Fresh jalapeno heat'],
    relatedItemIds: ['smash-combo-1', 'smash-side-1', 'smash-shake-1'],
  },
  'smash-classic-1': {
    benefits: ['Truffle aioli', 'Roasted wild mushrooms', 'Aged swiss finish'],
    relatedItemIds: ['smash-combo-1', 'smash-side-1', 'smash-shake-1'],
  },
  i1: {
    benefits: ['Fresh mozzarella', 'San Marzano sauce', 'Wood-fired finish'],
    relatedItemIds: ['i2', 'i3', 'i4'],
  },
  i2: {
    benefits: ['Double pepperoni', 'Extra cheese', 'Customer favorite'],
    relatedItemIds: ['i1', 'i3', 'i4'],
  },
};

export function getItemDetailContent(item: MenuItemData): ItemDetailContent {
  return ITEM_DETAIL_CONTENT[item.id] ?? {};
}

export function findMenuItem(categories: MenuCategory[], itemId: string) {
  for (const category of categories) {
    const item = category.menuItems.find((menuItem) => menuItem.id === itemId);
    if (item) return { item, category };
  }

  return null;
}
