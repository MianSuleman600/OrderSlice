// src/features/inventory/components/recipes/RecipeStepIndicator.tsx

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RecipeStepIndicatorProps {
  currentStep: number;
  canProceedToStep2: boolean;
  canProceedToStep3: boolean;
  onStepClick: (step: number) => void;
}

const STEPS = [
  { number: 1, label: 'Select Item' },
  { number: 2, label: 'Ingredients' },
  { number: 3, label: 'Review & Save' },
] as const;

export function RecipeStepIndicator({
  currentStep,
  canProceedToStep2,
  canProceedToStep3,
  onStepClick,
}: RecipeStepIndicatorProps) {
  const isAccessible = (step: number): boolean => {
    if (step === 1) return true;
    if (step === 2) return canProceedToStep2;
    if (step === 3) return canProceedToStep3;
    return false;
  };

  return (
    <div className="flex items-center">
      {STEPS.map((step, index) => {
        const active = currentStep === step.number;
        const completed = currentStep > step.number;
        const accessible = isAccessible(step.number);

        return (
          <div key={step.number} className="flex items-center">
            <button
              type="button"
              disabled={!accessible}
              onClick={() => accessible && onStepClick(step.number)}
              className={cn(
                'flex items-center gap-2 rounded-lg px-2.5 py-1.5 transition-all',
                active && 'text-primary',
                completed && 'text-emerald-600 dark:text-emerald-400',
                !active && !completed && accessible && 'cursor-pointer text-muted-foreground hover:text-foreground',
                !accessible && 'cursor-not-allowed opacity-40',
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-all',
                  active && 'border-primary bg-primary text-primary-foreground',
                  completed && 'border-emerald-500 bg-emerald-500 text-white',
                  !active && !completed && 'border-border bg-background text-muted-foreground',
                )}
              >
                {completed ? <Check className="h-3 w-3" /> : step.number}
              </span>
              <span className="hidden text-xs font-medium sm:inline">{step.label}</span>
            </button>

            {index < STEPS.length - 1 && (
              <div
                className={cn(
                  'mx-1 h-px w-6 transition-colors sm:w-10',
                  currentStep > step.number ? 'bg-emerald-500' : 'bg-border',
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
