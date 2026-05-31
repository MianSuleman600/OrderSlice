import type { MenuCategory, MenuItemData } from '@/features/shops/api/shopApi';

export type ItemOption = {
  id: string;
  label: string;
  price: number;
  icon: 'cheese' | 'chili' | 'drink' | 'sauce' | 'meal' | 'protein';
  description?: string;
  imageUrl?: string;
};

export type ItemOptionGroup = {
  id: string;
  title: string;
  subtitle: string;
  selection: 'single' | 'multiple';
  required?: boolean;
  kind?: 'variant' | 'spice' | 'toppings' | 'sides' | 'extras';
  helperText?: string;
  options: ItemOption[];
};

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

function pizzaOptions(): ItemOptionGroup[] {
  return [
    {
      id: 'spice-level',
      title: 'Spice Level',
      subtitle: 'Choose your heat preference.',
      selection: 'single',
      kind: 'spice',
      helperText: 'Medium',
      options: [
        { id: 'mild', label: 'Mild', price: 0, icon: 'chili' },
        { id: 'medium', label: 'Medium', price: 0, icon: 'chili' },
        { id: 'hot', label: 'Hot', price: 0, icon: 'chili' },
      ],
    },
    {
      id: 'crust',
      title: 'Choose Size',
      subtitle: 'Pick the pizza size that fits your appetite.',
      selection: 'single',
      required: true,
      kind: 'variant',
      options: [
        { id: 'regular', label: 'Regular', price: 0, icon: 'meal', description: 'Base size included' },
        { id: 'large', label: 'Large', price: 220, icon: 'meal', description: 'Best for sharing' },
        { id: 'family', label: 'Family', price: 420, icon: 'meal', description: 'Party-size option' },
      ],
    },
    {
      id: 'toppings',
      title: 'Add Toppings',
      subtitle: 'Customize your pizza with extra flavor.',
      selection: 'multiple',
      kind: 'toppings',
      helperText: '+Rs 120 each',
      options: [
        { id: 'extra-cheese', label: 'Extra cheese', price: 120, icon: 'cheese' },
        { id: 'jalapeno', label: 'Jalapeno', price: 120, icon: 'chili' },
        { id: 'olives', label: 'Black olives', price: 120, icon: 'meal' },
        { id: 'pepperoni', label: 'Pepperoni', price: 160, icon: 'protein' },
      ],
    },
    {
      id: 'sides',
      title: 'Side Options',
      subtitle: 'Make it a meal.',
      selection: 'single',
      kind: 'sides',
      helperText: 'Meal add-ons',
      options: [
        { id: 'none', label: 'No side', price: 0, icon: 'meal', description: 'Keep it simple' },
        { id: 'fries', label: 'Regular fries', price: 190, icon: 'meal', description: 'Crispy seasoned fries' },
        { id: 'garlic-bread', label: 'Garlic bread', price: 240, icon: 'sauce', description: 'Toasted buttery slices' },
      ],
    },
  ];
}

function shawarmaOptions(): ItemOptionGroup[] {
  return [
    {
      id: 'bread',
      title: 'Bread style',
      subtitle: 'Pick the wrap style.',
      selection: 'single',
      required: true,
      options: [
        { id: 'classic-wrap', label: 'Classic wrap', price: 0, icon: 'meal' },
        { id: 'arabic-wrap', label: 'Arabic bread', price: 60, icon: 'meal' },
      ],
    },
    {
      id: 'extras',
      title: 'Extras',
      subtitle: 'Optional add-ons.',
      selection: 'multiple',
      options: [
        { id: 'extra-chicken', label: 'Extra chicken', price: 140, icon: 'protein' },
        { id: 'extra-sauce', label: 'Garlic sauce', price: 50, icon: 'sauce' },
        { id: 'fries-inside', label: 'Fries inside', price: 60, icon: 'meal' },
      ],
    },
  ];
}

function burgerOptions(): ItemOptionGroup[] {
  return [
    {
      id: 'spice-level',
      title: 'Spice Level',
      subtitle: 'Choose how bold you want the burger.',
      selection: 'single',
      kind: 'spice',
      helperText: 'Medium',
      options: [
        { id: 'mild', label: 'Mild', price: 0, icon: 'chili' },
        { id: 'medium', label: 'Medium', price: 0, icon: 'chili' },
        { id: 'hot', label: 'Hot', price: 0, icon: 'chili' },
      ],
    },
    {
      id: 'toppings',
      title: 'Add Toppings',
      subtitle: 'Fresh extras layered into your burger.',
      selection: 'multiple',
      kind: 'toppings',
      helperText: '+$1.50 each',
      options: [
        {
          id: 'tomato',
          label: 'Tomato',
          price: 1.5,
          icon: 'meal',
          imageUrl:
            'https://lh3.googleusercontent.com/aida-public/AB6AXuAy4CC8kTEWCfgJvfXUtgrAH2FQ9jzXekLEoS_7dfzzC1MJ5SCD0Lv9YrdbCqu6X8TrSFMe41Y606T1cQfeDCmsfcg-5zYHPQgj8UmY7CamhuasrpWLrlKrZT4RAJhpjON4tuuNEc8__YoFNKjpKpuXUN7T_-IW9hjPtd5ooMP_bthedph-cVJXOWw2df-cl0Gl97FlmVdWETXDs71jMiKg7WfkPwsRQBiHtkcnNoF4373N-o4MVn1sq8ldb2EiqgT1Gk1ZQx1vtQFd',
        },
        {
          id: 'onions',
          label: 'Onions',
          price: 1.5,
          icon: 'meal',
          imageUrl:
            'https://lh3.googleusercontent.com/aida-public/AB6AXuBgcUv7CSw1limRHhTed8TT-S87YlHwa7_T789vwcoZWy_YU3UD66lC2sloclecnFaRA0zgVFBFt32jn0oMWjFofz_ZOcxOaKH_In0D7JrdvRQoSrn-F9xhZ9iTdTu7TPzVIBDxBVliLZWmepGGnqjYc2WaasAXhGBgVKOXOH4u1-3n_7qU87JS6Uwhuo0r5kAFTcQrZ3K5AEEK7D7UFNtU56q0wkA7uoXh078e8_m8s4OYYZbbyfylHRTovsXLjrx2uYZ9ftFCUgKB',
        },
        {
          id: 'pickles',
          label: 'Pickles',
          price: 1.5,
          icon: 'meal',
          imageUrl:
            'https://lh3.googleusercontent.com/aida-public/AB6AXuAsQXBVfbGUmQO5gMuiVhORmzPoDd_ERcnbkDAigvEE0eLwv_YE8C8MiP270RFSndDzm-JfQW1QlfIMcpngtBadlwu79opPvrKLmq6ze2ip_CKUGinSx9mn-4BARO7E3fM4fk-NoL2hYzBlyqVLf5bM-YrYBOW75boEHTlqsgXEA3IHG6h6gI6X0VQHQEr8R3LZyb-nrkK78p_G1AjnKggXl3HsYbNpDPrqwmtVlKd1t7c5yQEyxDziuW1pBflWubYtmZveLGVVbeHN',
        },
        {
          id: 'bacon',
          label: 'Bacon',
          price: 1.5,
          icon: 'protein',
          imageUrl:
            'https://lh3.googleusercontent.com/aida-public/AB6AXuBQh7RNZeG_DSMr3jKMYdpOLbvR1jV3cWShb5TPRrb9sAqZbNKoXZ3os6zaaKNJXUydUZRvuykv68QE2J0Z8hG-xqUXYWxYArw6nzFws0CHA4f5y1jCM3-diBt7M8oGFh5ALl9b_DCtc_foIN9mpT2uAi61HNKhjXj4WIi-t4IbkyOBW_h0hmA8Dmh0DO80m6vwijJMsz9hHSoIwhQcwzN0P4AYGqYyiOP_V8f-8DPwAl7VQFnw7kijoBec2OPMImBFfxEfS2nH4T-M',
        },
      ],
    },
    {
      id: 'sides',
      title: 'Side Options',
      subtitle: 'Make it a meal.',
      selection: 'single',
      kind: 'sides',
      helperText: 'Make it a meal',
      options: [
        {
          id: 'fries',
          label: 'Fries',
          price: 3,
          icon: 'meal',
          description: 'Golden crispy fries',
          imageUrl:
            'https://lh3.googleusercontent.com/aida-public/AB6AXuAq97h9_kY-deH6uZQFXrADU-gp8ESpIE5MjBDSZIDJtZpmCQiw8uig9-itQb6pRL7cTmmOYbC1x2j_qLsNH-q9NETVwMXLic-NmYL9w3VumQGFxEqKLcNhcj8L5WzDojn5HaNt2eTYuWBjHVrUmmQR68j3DU3UN0qxAsMLaCDWf9jGhb4RvravP8kGkyshwQbdID98Q7w9P8PBE1IeNYQ0QEV4yrMlPRTtK3HMmkswDaYkL-8Kl78R7CiAcFNjV9N_ol7tZnxnwBA0',
        },
        {
          id: 'onion-rings',
          label: 'Onion Rings',
          price: 4,
          icon: 'meal',
          description: 'Crispy golden onion rings',
          imageUrl:
            'https://lh3.googleusercontent.com/aida-public/AB6AXuBa6pZMN-GfG1dWlPs-6DHVkFkf985O9dZMz4Ms7WNzx-iAoWBCW_-33qwKSAc8MdOfzq8XI1LgF6W4wlrbKQWAmLeLG5MdWW3n_JruOnSbJFRHTu9qko9HVTZK6LS2QjQGdiNRFRe5EgqB0JqL6Oj8Ia67EQQD8TiresX1h3DyGUnkEqojPQ0vL3-FQS50fpzEayalVt9ZQXzV0fqXlOwfULQsvmKQUWCMFEA0pmR7ZyMJau3we_nqm-WuaAgVpsEJxmHwFENFl1po',
        },
      ],
    },
  ];
}

export function getOptionGroupsForItem(item: MenuItemData): ItemOptionGroup[] {
  const haystack = `${item.name} ${item.description ?? ''}`.toLowerCase();

  if (haystack.includes('shawarma')) return shawarmaOptions();
  if (haystack.includes('burger')) return burgerOptions();
  if (haystack.includes('pizza')) return pizzaOptions();

  return [
    {
      id: 'extras',
      title: 'Extras',
      subtitle: 'Optional add-ons for this item.',
      selection: 'multiple',
      kind: 'extras',
      options: [
        { id: 'sauce', label: 'Extra sauce', price: 50, icon: 'sauce' },
        { id: 'drink', label: 'Soft drink', price: 120, icon: 'drink' },
      ],
    },
  ];
}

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

export function buildCartNotes(
  groups: ItemOptionGroup[],
  selections: Record<string, string[]>,
  specialInstructions: string
) {
  const lines: string[] = [];

  for (const group of groups) {
    const selectedIds = selections[group.id] ?? [];
    if (selectedIds.length === 0) continue;

    const selectedLabels = group.options
      .filter((option) => selectedIds.includes(option.id))
      .map((option) => option.label);

    if (selectedLabels.length > 0) {
      lines.push(`${group.title}: ${selectedLabels.join(', ')}`);
    }
  }

  if (specialInstructions.trim()) {
    lines.push(`Notes: ${specialInstructions.trim()}`);
  }

  return lines.join(' | ');
}
