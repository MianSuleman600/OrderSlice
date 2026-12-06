export type InstructionChipConfig = {
  id: string;
  label: string;
  noteText: string;
};

export const QUICK_INSTRUCTION_CHIPS: InstructionChipConfig[] = [
  { id: 'no-onion', label: 'Pyaz nahi (No onion)', noteText: 'Pyaz nahi (No onion)' },
  { id: 'mild', label: 'Kam mirch (Mild)', noteText: 'Kam mirch (Mild)' },
  { id: 'extra-spicy', label: 'Tez mirch (Extra spicy)', noteText: 'Tez mirch (Extra spicy)' },
  { id: 'extra-crispy', label: 'Extra crispy', noteText: 'Extra crispy' },
  { id: 'cut-8', label: '8 tukre (8 slices)', noteText: 'Cut in 8 slices' },
];
