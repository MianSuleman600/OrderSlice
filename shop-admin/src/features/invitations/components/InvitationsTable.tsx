'use client';

import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { Copy } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useInvites } from '@/hooks/useInvites';
import { Invite } from '@/types/invites';

export default function InvitationsTable() {
  const { data: invites, isLoading } = useInvites();

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success('Invite URL copied to clipboard!');
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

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
            {invites?.map((invite: Invite) => (
              <TableRow key={invite.id}>
                <TableCell>{invite.lead.name}</TableCell>
                <TableCell>{invite.lead.shopName}</TableCell>
                <TableCell>{invite.email}</TableCell>
                <TableCell>{format(new Date(invite.expiresAt), 'PPp')}</TableCell>
                <TableCell>
                  {invite.used 
                    ? 'Used' 
                    : new Date(invite.expiresAt) < new Date() 
                      ? 'Expired' 
                      : 'Pending'}
                </TableCell>
                <TableCell>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyUrl(invite.inviteUrl)}
                  >
                    <Copy className="h-4 w-4 mr-1" />
                    Copy URL
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}