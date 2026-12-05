'use client';

import { AppImage } from '@/src/components/media/AppImage';

import { TriangleAlert } from 'lucide-react';
import { ButtonLoadingContent } from '@/components/ui/loading';
import { Banner } from '@/src/features/banners/types';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface DeleteBannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  banner: Banner | null;
  onConfirm: () => void;
  isDeleting: boolean;
}

export function DeleteBannerDialog({
  open,
  onOpenChange,
  banner,
  onConfirm,
  isDeleting,
}: DeleteBannerDialogProps) {
  if (!banner) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="mb-1 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-950/40">
              <TriangleAlert className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <AlertDialogTitle className="text-lg font-semibold">
              Delete Banner
            </AlertDialogTitle>
          </div>

          <AlertDialogDescription asChild>
            <div className="space-y-3 pt-1 text-sm text-muted-foreground">
              <p>
                Are you sure you want to delete{' '}
                <span className="font-medium text-foreground">{banner.title}</span>?
                This action cannot be undone.
              </p>

              <div className="flex items-center gap-3 rounded-lg bg-muted p-3">
                <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded">
                  <AppImage image={banner.image ?? banner.imageUrl} alt={banner.title} sizes="64px" fallback="shop" fill />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {banner.title}
                  </p>
                  {banner.subtitle && (
                    <p className="truncate text-xs text-muted-foreground">
                      {banner.subtitle}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            disabled={isDeleting}
            className="border-red-600 bg-red-600 text-white hover:border-red-700 hover:bg-red-700 focus:ring-red-600"
          >
            {isDeleting ? <ButtonLoadingContent label="Deleting..." /> : 'Delete Banner'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
