'use client';

import { UseFormReturn, useWatch } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Zap, Timer, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BannerFormData } from '@/src/features/banners/schemas/bannerSchema';

function toLocalInput(iso?: string) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('sv-SE').replace(' ', 'T').slice(0, 16);
  } catch {
    return '';
  }
}

function toIsoOrUndefined(value: string) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

interface SchedulingTabProps {
  form: UseFormReturn<BannerFormData>;
}

export function SchedulingTab({ form }: SchedulingTabProps) {
  const hasCountdown = useWatch({ control: form.control, name: 'hasCountdown' }) ?? false;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-tertiary/20 p-4 sm:p-5 rounded-3xl border border-border">
        <FormField control={form.control} name="startDate" render={({ field }) => (
          <FormItem>
            <FormLabel className="font-black text-[11px] uppercase tracking-wider flex items-center gap-2 mb-2 text-foreground">
              <Calendar className="w-3.5 h-3.5 text-primary" /> Launch Date
            </FormLabel>
            <FormControl>
              <Input type="datetime-local" className="h-12 bg-background rounded-xl border-border text-foreground" value={toLocalInput(field.value)} onChange={(e) => field.onChange(toIsoOrUndefined(e.target.value))} />
            </FormControl>
            <FormMessage className="text-[10px]" />
          </FormItem>
        )} />
        <FormField control={form.control} name="endDate" render={({ field }) => (
          <FormItem>
            <FormLabel className="font-black text-[11px] uppercase tracking-wider flex items-center gap-2 mb-2 text-muted-foreground">
              <Calendar className="w-3.5 h-3.5" /> Expiry Date
            </FormLabel>
            <FormControl>
              <Input type="datetime-local" className="h-12 bg-background rounded-xl border-border text-foreground" value={toLocalInput(field.value)} onChange={(e) => field.onChange(toIsoOrUndefined(e.target.value))} />
            </FormControl>
            <FormMessage className="text-[10px]" />
          </FormItem>
        )} />
      </div>

      <div className={cn('p-4 sm:p-5 rounded-3xl border transition-all', hasCountdown ? 'bg-primary/5 border-primary/30' : 'bg-muted/30 border-border')}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex gap-3 items-center">
            <div className={cn('p-2 rounded-xl transition-colors', hasCountdown ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'bg-muted text-muted-foreground')}>
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <Label className="font-black text-sm uppercase tracking-tight text-foreground">Flash Countdown</Label>
              <p className="text-[10px] text-muted-foreground font-bold">Drive urgency with a live timer</p>
            </div>
          </div>
          <Switch checked={hasCountdown} onCheckedChange={(val) => {
            form.setValue('hasCountdown', val, { shouldDirty: true, shouldValidate: true });
            if (!val) form.setValue('countdownEnd', undefined, { shouldDirty: true, shouldValidate: true });
          }} className="data-[state=checked]:bg-primary" />
        </div>

        {hasCountdown && (
          <FormField control={form.control} name="countdownEnd" render={({ field }) => (
            <FormItem className="animate-in slide-in-from-top-4 duration-300">
              <div className="flex items-center gap-2 mb-2 text-primary font-black text-[10px] uppercase">
                <Timer className="w-4 h-4" /> Clock Stop Time
              </div>
              <FormControl>
                <Input type="datetime-local" className="h-12 bg-background rounded-xl border-primary/40 text-foreground" value={toLocalInput(field.value)} onChange={(e) => field.onChange(toIsoOrUndefined(e.target.value))} />
              </FormControl>
              <FormMessage className="text-[10px]" />
            </FormItem>
          )} />
        )}
      </div>
    </div>
  );
}
