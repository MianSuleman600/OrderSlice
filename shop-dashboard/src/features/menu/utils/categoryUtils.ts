// src/features/menu/utils/categoryUtils.ts

export type CategoryType =
  | 'pizza'
  | 'wings'
  | 'drinks'
  | 'pasta'
  | 'fries'
  | 'burgers'
  | 'deals'
  | 'generic';

/**
 * Detect category type from category name (case-insensitive keyword matching).
 * Used to show relevant preset sizes and enable/disable variant mode.
 */
export function detectCategoryType(categoryName: string): CategoryType {
  const name = categoryName.toLowerCase();
  if (name.includes('pizza'))                           return 'pizza';
  if (name.includes('wing'))                            return 'wings';
  if (name.includes('drink') || name.includes('beverage') || name.includes('juice')) return 'drinks';
  if (name.includes('pasta') || name.includes('noodle')) return 'pasta';
  if (name.includes('fries') || name.includes('french') || name.includes('chips')) return 'fries';
  if (name.includes('burger') || name.includes('sandwich') || name.includes('wrap')) return 'burgers';
  if (name.includes('deal') || name.includes('combo') || name.includes('offer'))     return 'deals';
  return 'generic';
}

export interface CategoryConfig {
  type: CategoryType;
  /** Preset size labels shown as quick-add chips */
  presetSizes: string[];
  /** Whether this category logically supports size variants */
  supportsVariants: boolean;
  /** Helpful hint shown in the pricing tab */
  variantHint: string;
  /** Label for the size name field */
  sizeLabel: string;
}

const CONFIGS: Record<CategoryType, CategoryConfig> = {
  pizza: {
    type: 'pizza',
    supportsVariants: true,
    presetSizes: ['S', 'M', 'L', 'XL'],
    sizeLabel: 'Size',
    variantHint: 'Pizza comes in inch-based sizes. Add S/M/L/XL with individual pricing.',
  },
  wings: {
    type: 'wings',
    supportsVariants: true,
    presetSizes: ['6 pcs', '12 pcs', '18 pcs', '24 pcs'],
    sizeLabel: 'Piece Count',
    variantHint: 'Wings are sold by piece count. Add each count with its price.',
  },
  drinks: {
    type: 'drinks',
    supportsVariants: true,
    presetSizes: ['250ml', '500ml', '1L', '1.5L'],
    sizeLabel: 'Volume',
    variantHint: 'Drinks are sold by volume. Add each bottle/cup size with its price.',
  },
  pasta: {
    type: 'pasta',
    supportsVariants: true,
    presetSizes: ['Half', 'Full'],
    sizeLabel: 'Portion',
    variantHint: 'Pasta is available in Half and Full portions. Set pricing for each portion size.',
  },
  fries: {
    type: 'fries',
    supportsVariants: true,
    presetSizes: ['Half', 'Full'],
    sizeLabel: 'Portion',
    variantHint: 'Fries are available in Half and Full portions. Set pricing for each portion size.',
  },
  burgers: {
    type: 'burgers',
    supportsVariants: false,
    presetSizes: [],
    sizeLabel: 'Size',
    variantHint: 'Burgers are single items. Set one base price per item.',
  },
  deals: {
    type: 'deals',
    supportsVariants: false,
    presetSizes: [],
    sizeLabel: 'Size',
    variantHint: 'Deals are fixed bundles. Set one price for the entire deal.',
  },
  generic: {
    type: 'generic',
    supportsVariants: true,
    presetSizes: ['S', 'M', 'L', 'XL'],
    sizeLabel: 'Size / Variant',
    variantHint: 'Add size or variant options with individual pricing.',
  },
};

export function getCategoryConfig(categoryName: string): CategoryConfig {
  return CONFIGS[detectCategoryType(categoryName)];
}