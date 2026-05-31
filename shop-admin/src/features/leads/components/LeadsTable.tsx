'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLeads, useCreateInvite } from '@/hooks/useLeads';
import { format } from 'date-fns';
import { Copy, Send, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Lead } from '@/types/leads';

export default function LeadsTable() {
  const queryClient = useQueryClient();
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const { data, isLoading } = useLeads();
  const leads = data?.leads ?? [];

  const createInviteMutation = useCreateInvite();

  const handleCreateInvite = (leadId: string) => {
    createInviteMutation.mutate(leadId, {
      onSuccess: (data) => {
        toast.success('Invite created successfully!');
        navigator.clipboard.writeText(data.inviteUrl);
        setCopiedUrl(data.inviteUrl);
        toast.success('Invite URL copied to clipboard!');
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : 'Failed to create invite');
      },
    });
  };

  const getStatusBadge = (status: Lead['status']) => {
    const variants = {
      pending: 'secondary',
      invited: 'default',
      converted: 'default',
      rejected: 'destructive',
    } as const;
    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leads Management</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Shop Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created At</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads?.map((lead) => (
              <TableRow key={lead.id}>
                <TableCell>{lead.name}</TableCell>
                <TableCell>{lead.shopName}</TableCell>
                <TableCell>{lead.phone}</TableCell>
                <TableCell>{lead.email}</TableCell>
                <TableCell>{getStatusBadge(lead.status)}</TableCell>
                <TableCell>{format(new Date(lead.createdAt), 'PP')}</TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    {lead.status === 'pending' && (
                      <Button
                        size="sm"
                        onClick={() => handleCreateInvite(lead.id)}
                        disabled={createInviteMutation.isPending}
                      >
                        <Send className="h-4 w-4 mr-1" />
                        Generate Invite
                      </Button>
                    )}
                    {lead.status === 'invited' && lead.inviteUrl && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard.writeText(lead.inviteUrl!);
                            setCopiedUrl(lead.inviteUrl!);
                            toast.success('Invite URL copied to clipboard!');
                          }}
                        >
                          <Copy className="h-4 w-4 mr-1" />
                          Copy Invite
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(lead.inviteUrl, '_blank')}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          Preview
                        </Button>
                      </div>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {copiedUrl && (
          <div className="mt-4 p-2 bg-muted rounded">
            <p className="text-sm">Copied URL: {copiedUrl}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}