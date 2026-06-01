'use client';

import { useState } from 'react';
import { useLeads, useCreateInvite } from '@/hooks/useLeads';
import { format } from 'date-fns';
import { Copy, Send, Eye, MessageCircle, Check } from 'lucide-react';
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

const PLAN_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  yearly: 'Yearly',
  lifetime: 'Lifetime',
};

function getPlanBadge(planId: string | undefined | null) {
  if (!planId) return null;
  return (
    <Badge variant="outline" className="text-[10px] uppercase tracking-wider">
      {PLAN_LABELS[planId] ?? planId}
    </Badge>
  );
}

export default function LeadsTable() {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const { data, isLoading } = useLeads();
  const leads = data?.leads ?? [];

  const createInviteMutation = useCreateInvite();

  const handleCreateInvite = (leadId: string) => {
    createInviteMutation.mutate(leadId, {
      onSuccess: (data) => {
        toast.success('Invite created & email sent!');
        navigator.clipboard.writeText(data.inviteUrl);
        setCopiedUrl(data.inviteUrl);
        toast.success('Invite URL copied to clipboard!');
      },
      onError: (error) => {
        toast.error(error instanceof Error ? error.message : 'Failed to create invite');
      },
    });
  };

  const copyToClipboard = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    toast.success('Invite URL copied!');
  };

  const sendViaWhatsApp = (phone: string, inviteUrl: string) => {
    const message = encodeURIComponent(
      `Dear Customer! You're invited to join OrderSlice.\n\nClick here to register: ${inviteUrl}\n\nThis link expires in 24 hours.`
    );
    window.open(`https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${message}`, '_blank');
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
              <TableHead>Plan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads?.map((lead) => (
              <TableRow key={lead.id}>
                <TableCell className="font-medium">{lead.name}</TableCell>
                <TableCell>{lead.shopName}</TableCell>
                <TableCell className="font-mono text-xs">{lead.phone}</TableCell>
                <TableCell className="text-xs">{lead.email}</TableCell>
                <TableCell>{getPlanBadge(lead.planId)}</TableCell>
                <TableCell>{getStatusBadge(lead.status)}</TableCell>
                <TableCell className="text-xs">{format(new Date(lead.createdAt), 'PP')}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    {lead.status === 'pending' && (
                      <Button
                        size="sm"
                        onClick={() => handleCreateInvite(lead.id)}
                        disabled={createInviteMutation.isPending}
                      >
                        <Send className="h-3.5 w-3.5 mr-1.5" />
                        Generate Invite
                      </Button>
                    )}
                    {lead.status === 'invited' && lead.inviteUrl && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyToClipboard(lead.inviteUrl!)}
                        >
                          <Copy className="h-3.5 w-3.5 mr-1.5" />
                          Copy
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => sendViaWhatsApp(lead.phone, lead.inviteUrl!)}
                        >
                          <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
                          WhatsApp
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(lead.inviteUrl, '_blank')}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1.5" />
                          Preview
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {copiedUrl && (
          <div className="mt-4 p-3 bg-muted rounded flex items-start gap-2 text-sm">
            <Check className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
            <span className="break-all">{copiedUrl}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
