'use client';

import { useState } from 'react';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useDebouncedCallback } from 'use-debounce';

interface SearchBarProps {
  placeholder?: string;
  className?: string;
  value?: string;
  onChange?: (value: string) => void;
  autoFocus?: boolean;
}

export default function SearchBar({
  placeholder = 'Search...',
  className = '',
  value: controlledValue,
  onChange,
  autoFocus = false,
}: SearchBarProps) {
  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState('');

  const currentValue = isControlled ? controlledValue : internalValue;

  const debouncedOnChange = useDebouncedCallback((term: string) => {
    if (!isControlled) onChange?.(term);
  }, 300);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value;
    if (isControlled) {
      onChange?.(term);
    } else {
      setInternalValue(term);
      debouncedOnChange(term);
    }
  };

  const handleClear = () => {
    if (isControlled) {
      onChange?.('');
    } else {
      setInternalValue('');
      onChange?.('');
    }
  };

  return (
    <div className={`relative w-full ${className}`} role="search">
      <div className="group relative">
        <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <input
          type="search"
          placeholder={placeholder}
          value={currentValue}
          onChange={handleChange}
          autoFocus={autoFocus}
          aria-label={placeholder}
          className="h-10 w-full rounded-xl border border-input bg-background/50 pl-11 pr-10 focus:ring-2 focus:ring-primary/20 outline-none transition-all"
        />
        {currentValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <XMarkIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
