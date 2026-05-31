'use client';

import { ReactNode } from 'react';
import { Package } from 'lucide-react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export default function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="mb-4 text-neutral-300">
        {icon || <Package size={48} />}
      </div>
      <h3 className="text-lg font-semibold text-neutral-700">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-neutral-400 max-w-xs">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
