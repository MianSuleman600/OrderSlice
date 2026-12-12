export type InstructionChipConfig = {
  id: string;
  label: string;
  noteText: string;
};

export const QUICK_INSTRUCTION_CHIPS: InstructionChipConfig[] = [
  { id: 'no-onion', label: 'No onion', noteText: 'No onion' },
  { id: 'mild', label: 'Mild', noteText: 'Mild' },
  { id: 'extra-spicy', label: 'Extra spicy', noteText: 'Extra spicy' },
  { id: 'extra-crispy', label: 'Extra crispy', noteText: 'Extra crispy' },
  { id: 'cut-8', label: '8 slices', noteText: 'Cut into 8 slices' },
];
