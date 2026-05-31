'use client';

import { Category } from '@/src/features/menu/types';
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

interface DeleteCategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: Category | null;
  onConfirm: () => void;
  isDeleting: boolean;
}

export function DeleteCategoryDialog({
  open,
  onOpenChange,
  category,
  onConfirm,
  isDeleting,
}: DeleteCategoryDialogProps) {
  if (!category) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            Delete Category?
          </AlertDialogTitle>

          {/*
           * ✅ FIX: AlertDialogDescription renders as <p> by default.
           *    Block elements (<div>) inside <p> is invalid HTML → hydration error.
           *    Use asChild to render as <div>, then use only inline/span elements inside.
           */}
          <AlertDialogDescription asChild>
            <div className="space-y-3 pt-2">
              <span className="block text-sm text-muted-foreground">
                Are you sure you want to delete{' '}
                <span className="font-semibold text-foreground">{category.name}</span>?
              </span>

              {category.itemCount > 0 && (
                <span className="block bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                  <span className="block text-destructive text-sm font-medium">
                    ⚠️ This category contains {category.itemCount}{' '}
                    {category.itemCount === 1 ? 'item' : 'items'}
                  </span>
                  <span className="block text-destructive text-xs mt-1">
                    These items will need to be reassigned or deleted.
                  </span>
                </span>
              )}

              <span className="block text-sm text-muted-foreground">
                This action cannot be undone.
              </span>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          {/*
           * ✅ Using plain Button (not AlertDialogAction) so the dialog only
           *    closes when the parent's onSuccess fires, not immediately on click.
           */}
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? <ButtonLoadingContent label="Deleting..." /> : 'Delete Category'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}