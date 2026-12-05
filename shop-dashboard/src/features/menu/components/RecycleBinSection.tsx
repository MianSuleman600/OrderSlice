'use client';

import { AppImage } from '@/src/components/media/AppImage';

import { useState } from 'react';
import { Trash2, RotateCcw, UtensilsCrossed, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useRecycleBin } from '../hooks/useRecycleBin';
import { formatDistanceToNow } from 'date-fns';

export function RecycleBinSection() {
  const [isOpen, setIsOpen] = useState(false);
  const { deletedItems, isLoading, restoreItem, isRestoring, restoringId } = useRecycleBin();

  const count = deletedItems.length;

  return (
    <div className="rounded-2xl border border-border/50 bg-card overflow-hidden">
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-destructive/10 flex items-center justify-center">
            <Trash2 className="w-4 h-4 text-destructive" />
          </div>
          <div>
            <p className="text-sm font-black uppercase tracking-wider text-foreground">Recycle Bin</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isLoading ? 'Loading…' : count === 0 ? 'No deleted items' : `${count} deleted item${count !== 1 ? 's' : ''}`}
            </p>
          </div>
          {count > 0 && (
            <Badge variant="destructive" className="ml-1 text-[10px] font-black px-2">
              {count}
            </Badge>
          )}
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      {isOpen && (
        <div className="border-t border-border/50">
          {isLoading ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              Loading deleted items…
            </div>
          ) : count === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-6">
              <UtensilsCrossed className="w-10 h-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-bold text-foreground">Recycle bin is empty</p>
              <p className="text-xs text-muted-foreground mt-1">Deleted menu items will appear here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border/30">
              {deletedItems.map((item) => {
                const deletedAgo = item.updatedAt
                  ? formatDistanceToNow(new Date(item.updatedAt), { addSuffix: true })
                  : null;
                const isRestoringThis = isRestoring && restoringId === item.id;

                return (
                  <li key={item.id} className="flex items-center gap-4 px-6 py-4 hover:bg-muted/20 transition-colors">
                    {item.imageUrl ? (
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl opacity-60">
                        <AppImage image={item.image ?? item.imageUrl} alt={item.name} sizes="40px" fill />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center shrink-0">
                        <UtensilsCrossed className="w-4 h-4 text-muted-foreground/40" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground truncate line-through decoration-muted-foreground/40">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {item.category?.name ?? 'Uncategorized'}
                        {deletedAgo && <span className="ml-2 opacity-60">· deleted {deletedAgo}</span>}
                      </p>
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => restoreItem(item.id)}
                      disabled={isRestoringThis}
                      className="shrink-0 rounded-xl border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700 font-bold text-xs"
                    >
                      <RotateCcw className={`w-3 h-3 mr-1.5 ${isRestoringThis ? 'animate-spin' : ''}`} />
                      Restore
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
