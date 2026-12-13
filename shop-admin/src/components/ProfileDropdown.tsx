'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { User, Settings, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAdminLogout, useAdminSession } from '@/hooks/useAdminAuth';
import { useProfile } from '@/hooks/useProfile';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function ProfileDropdown() {
  const logoutMutation = useAdminLogout();
  const { data: session } = useAdminSession();
  const { data: profile } = useProfile();

  const displayName = profile?.fullName || session?.fullName || 'Admin User';
  const displayEmail = profile?.email || session?.email || '';
  const avatarUrl = profile?.avatarUrl || '';
  const initials = useMemo(
    () => displayName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    [displayName],
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0">
          <Avatar className="h-10 w-10 border border-border shadow-sm">
            <AvatarImage src={avatarUrl} alt={displayName} />
            <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <div className="border-b border-border px-3 py-2">
          <p className="truncate text-sm font-bold text-foreground">{displayName}</p>
          <p className="truncate text-xs text-muted-foreground">{displayEmail}</p>
        </div>
        <DropdownMenuItem asChild>
          <Link href="/profile" className="flex items-center">
            <User className="mr-2 h-4 w-4" />
            Profile
          </Link>
        </DropdownMenuItem>
        {(session?.adminAccess ?? 'platform') === 'platform' && <DropdownMenuItem asChild>
          <Link href="/settings" className="flex items-center">
            <Settings className="mr-2 h-4 w-4" />
            Settings
          </Link>
        </DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => logoutMutation.mutate('local')} disabled={logoutMutation.isPending}>
          <LogOut className="mr-2 h-4 w-4" />
          {logoutMutation.isPending ? 'Logging out...' : 'Log out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
