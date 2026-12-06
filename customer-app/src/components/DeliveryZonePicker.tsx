'use client';

import { findZonePath, type DeliveryZone } from '@/src/lib/deliveryZones';

const LEVELS = ['District', 'Town', 'Area'];

export function DeliveryZonePicker({ zones, value, onChange }: {
  zones: DeliveryZone[];
  value: string | null;
  onChange: (zone: DeliveryZone | null) => void;
}) {
  const path = value ? findZonePath(zones, value) : [];
  const options = [zones, ...path.map(zone => zone.children)];

  return <div className="grid gap-2">
    {LEVELS.map((name, index) => {
      const choices = options[index];
      if (!choices?.length) return null;
      return <label key={name} className="grid gap-1 text-sm font-medium">
        {name}
        <select
          className="min-h-11 rounded-xl border border-border bg-background px-3 text-foreground"
          value={path[index]?.id ?? ''}
          onChange={event => onChange(choices.find(zone => zone.id === event.target.value) ?? path[index - 1] ?? null)}
        >
          <option value="">{index ? `All ${name.toLowerCase()}s` : 'Select district'}</option>
          {choices.map(zone => <option key={zone.id} value={zone.id}>{zone.name}{zone.nameUr ? ` · ${zone.nameUr}` : ''}</option>)}
        </select>
      </label>;
    })}
  </div>;
}
