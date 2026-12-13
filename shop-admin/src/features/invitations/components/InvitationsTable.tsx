'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { Copy } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useInvites, useRevokeInvite } from '@/hooks/useInvites';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Invite } from '@/types/invites';

export default function InvitationsTable() {
  const { data: invites, isLoading, isError, refetch } = useInvites();
  const revokeInvite = useRevokeInvite();
  const [selected, setSelected] = useState<Invite | null>(null);

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Invite link copied');
    } catch {
      toast.error('Could not copy the invite link');
    }
  };

  if (isLoading) {
    return <p role="status">Loading invitations…</p>;
  }

  if (isError) return <div role="alert">Could not load invitations. <Button variant="link" onClick={() => void refetch()}>Try again</Button></div>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>All Invitations</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lead Name</TableHead>
              <TableHead>Shop Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Expires At</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!invites?.length && <TableRow><TableCell colSpan={6}>No invitations yet.</TableCell></TableRow>}
            {invites?.map(invite => {
              const active = !invite.used && new Date(invite.expiresAt).getTime() > Date.now();
              return (
              <TableRow key={invite.id}>
                <TableCell>{invite.lead.name}</TableCell>
                <TableCell>{invite.lead.shopName}</TableCell>
                <TableCell>{invite.email}</TableCell>
                <TableCell>{format(new Date(invite.expiresAt), 'PPp')}</TableCell>
                <TableCell>
                  {invite.used ? 'Used' : active ? 'Pending' : 'Inactive'}
                </TableCell>
                <TableCell>
                  {active && <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => void copyUrl(invite.inviteUrl)}>
                      <Copy className="mr-1 h-4 w-4" /> Copy link
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelected(invite)}>Revoke</Button>
                  </div>}
                </TableCell>
              </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
      <AlertDialog open={Boolean(selected)} onOpenChange={open => { if (!open && !revokeInvite.isPending) setSelected(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke invitation?</AlertDialogTitle>
            <AlertDialogDescription>The registration link for {selected?.email} will stop working.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeInvite.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={revokeInvite.isPending} onClick={event => {
              event.preventDefault();
              if (selected) revokeInvite.mutate(selected.id, { onSuccess: () => setSelected(null) });
            }}>{revokeInvite.isPending ? 'Revoking…' : 'Revoke invitation'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
