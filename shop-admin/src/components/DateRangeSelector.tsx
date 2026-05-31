'use client';

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type DateRange = {
  dateFrom?: string;
  dateTo?: string;
};

export type { DateRange };

type Props = {
  value: DateRange;
  onChange: (range: DateRange) => void;
  isLoading?: boolean;
};

export default function DateRangeSelector({ value, onChange, isLoading }: Props) {
  const handleClear = () => {
    onChange({ dateFrom: undefined, dateTo: undefined });
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <Label htmlFor="dateFrom" className="text-xs">From</Label>
        <Input
          id="dateFrom"
          type="date"
          value={value.dateFrom ?? ''}
          onChange={(e) => onChange({ ...value, dateFrom: e.target.value || undefined })}
          className="h-9 w-40"
          disabled={isLoading}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="dateTo" className="text-xs">To</Label>
        <Input
          id="dateTo"
          type="date"
          value={value.dateTo ?? ''}
          onChange={(e) => onChange({ ...value, dateTo: e.target.value || undefined })}
          className="h-9 w-40"
          disabled={isLoading}
        />
      </div>

      {(value.dateFrom || value.dateTo) && (
        <Button variant="ghost" size="sm" className="h-9" onClick={handleClear} disabled={isLoading}>
          <RotateCcw className="h-3 w-3 mr-1" /> Clear
        </Button>
      )}
    </div>
  );
}