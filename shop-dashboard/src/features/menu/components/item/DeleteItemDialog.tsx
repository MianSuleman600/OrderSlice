'use client';

import { useEffect, useRef } from 'react';
import { MenuItem } from '@/src/features/menu/types';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonLoadingContent } from '@/components/ui/loading';

interface DeleteItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MenuItem | null;
  onConfirm: () => void;
  isDeleting: boolean;
}

export function DeleteItemDialog({
  open,
  onOpenChange,
  item,
  onConfirm,
  isDeleting,
}: DeleteItemDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Focus the cancel button when dialog opens
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => cancelRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [open]);

  if (!item) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent role="alertdialog" aria-label={`Delete ${item.name}`}>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-destructive" aria-hidden />
            Delete Menu Item?
          </AlertDialogTitle>

          <AlertDialogDescription asChild>
            <div className="space-y-1 pt-2">
              <span className="block text-sm text-muted-foreground">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-foreground">{item.name}</span>?
              </span>
              <span className="block text-sm text-muted-foreground">
                This action cannot be undone.
              </span>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} disabled={isDeleting}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? <ButtonLoadingContent label="Deleting..." /> : 'Delete Item'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}