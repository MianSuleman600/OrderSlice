'use client';

import { ReactNode } from 'react';
import { UseFormReturn } from 'react-hook-form';
import { FormField } from '@/components/ui/form';
import { DAYS_OF_WEEK, WEATHER_CONDITIONS, CUSTOMER_TYPES } from '@/src/features/banners/utils/constants';
import { cn } from '@/lib/utils';
import { Target, CloudSun, Users, Info, Check } from 'lucide-react';
import { BannerFormData } from '@/src/features/banners/schemas/bannerSchema';

interface TargetingTabProps {
  form: UseFormReturn<BannerFormData>;
}

type TargetOption = {
  value: string;
  label: string;
};

export function TargetingTab({ form }: TargetingTabProps) {
  const renderGroup = (
    title: string,
    icon: ReactNode,
    fieldName: 'targetDays' | 'targetWeather' | 'targetCustomerType',
    options: readonly TargetOption[],
    cols: string
  ) => (
    <section className="space-y-4 p-4 sm:p-5 rounded-3xl border border-border bg-muted/20">
      <div className="flex items-center gap-2 mb-2 border-b border-border pb-3">
        <span className="text-primary">{icon}</span>
        <h4 className="font-black text-[11px] uppercase tracking-widest text-foreground">{title}</h4>
      </div>
      <FormField
        control={form.control}
        name={fieldName}
        render={({ field }) => {
          const current: string[] = Array.isArray(field.value) ? [...field.value] : [];
          return (
            <div className={cn('grid gap-2', cols)}>
              {options.map((opt) => {
                const checked = current.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => {
                      const next = checked
                        ? current.filter((v) => v !== opt.value)
                        : [...current, opt.value];
                      field.onChange(next);
                    }}
                    className={cn(
                      'flex items-center gap-3 p-3 rounded-xl border transition-all select-none text-left',
                      checked
                        ? 'bg-primary text-primary-foreground border-primary shadow-md shadow-primary/10'
                        : 'bg-background border-border text-muted-foreground hover:border-primary/50'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-4 shrink-0 items-center justify-center rounded border transition-colors',
                        checked
                          ? 'border-primary-foreground bg-primary-foreground text-primary'
                          : 'border-foreground/20 bg-transparent text-transparent'
                      )}
                    >
                      <Check className="size-3" />
                    </span>
                    <span className="text-[10px] font-black uppercase truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          );
        }}
      />
    </section>
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="flex gap-2 p-3 bg-accent text-accent-foreground border border-primary/20 rounded-2xl text-[10px] font-bold">
        <Info className="w-4 h-4 shrink-0 text-primary" />
        If no segments are selected, the campaign targets ALL users.
      </div>
      {renderGroup('Active Days', <Target className="w-4 h-4" />, 'targetDays', DAYS_OF_WEEK, 'grid-cols-2 sm:grid-cols-4')}
      {renderGroup('Weather Triggers', <CloudSun className="w-4 h-4" />, 'targetWeather', WEATHER_CONDITIONS, 'grid-cols-1 sm:grid-cols-2')}
      {renderGroup('Segments', <Users className="w-4 h-4" />, 'targetCustomerType', CUSTOMER_TYPES, 'grid-cols-1 sm:grid-cols-2')}
    </div>
  );
}
