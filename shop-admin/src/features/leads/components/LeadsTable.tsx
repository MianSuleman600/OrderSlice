'use client';

import { useState } from 'react';
import { useLeads, useConfirmLeadAndInvite, useResendInviteEmail } from '@/hooks/useLeads';
import { copyToClipboard } from '@/lib/utils';
import { format } from 'date-fns';
import {
  Send,
  Copy,
  Eye,
  MessageCircle,
  Mail,
  Check,
  ChevronDown,
} from 'lucide-react';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Lead } from '@/types/leads';
import AdminLeadConfirmModal from './AdminLeadConfirmModal';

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
  const [confirmLead, setConfirmLead] = useState<Lead | null>(null);

  const { data, isLoading } = useLeads();
  const leads = data?.leads ?? [];

  const confirmMutation = useConfirmLeadAndInvite();
  const resendMutation = useResendInviteEmail();

  const handleConfirmAndInvite = (data: {
    finalPlanId: string;
    finalAmount: number;
    billingInterval: string;
    negotiationNote?: string;
  }) => {
    if (!confirmLead) return;
    confirmMutation.mutate(
      { leadId: confirmLead.id, data },
      {
        onSuccess: (result) => {
          setConfirmLead(null);
          setCopiedUrl(result.invite.inviteUrl);
        },
      },
    );
  };

  const handleCopyUrl = async (url: string) => {
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedUrl(url);
      toast.success('Invite URL copied!');
    } else {
      toast.error('Unable to copy URL. Please select and copy manually.');
    }
  };

  const sendViaWhatsApp = (phone: string, inviteUrl: string) => {
    const message = encodeURIComponent(
      `Dear Customer! You're invited to join OrderSlice.\n\nClick here to register: ${inviteUrl}\n\nThis link expires in 24 hours.`
    );
    window.open(`https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${message}`, '_blank');
  };

  const handleResendEmail = (leadId: string) => {
    resendMutation.mutate(leadId);
  };

  const handleRegenerateInvite = (lead: Lead) => {
    setConfirmLead(lead);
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
    <>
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
                <TableHead>Final Plan</TableHead>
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
                  <TableCell>
                    {lead.finalPlanId ? (
                      <Badge variant="default" className="text-[10px] uppercase tracking-wider">
                        {PLAN_LABELS[lead.finalPlanId] ?? lead.finalPlanId}
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>{getStatusBadge(lead.status)}</TableCell>
                  <TableCell className="text-xs">{format(new Date(lead.createdAt), 'PP')}</TableCell>
                  <TableCell>
                    {(lead.status === 'pending' || lead.status === 'invited') && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant={lead.status === 'pending' ? 'default' : 'outline'}>
                            {lead.status === 'pending' ? 'Generate Invite' : 'Actions'}
                            <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-44">
                          <DropdownMenuItem onClick={() => handleRegenerateInvite(lead)}>
                            <Send className="mr-2 h-4 w-4" />
                            {lead.status === 'pending' ? 'Send Invite' : 'Regenerate Invite'}
                          </DropdownMenuItem>
                          {lead.status === 'invited' && lead.inviteUrl && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handleCopyUrl(lead.inviteUrl!)}>
                                <Copy className="mr-2 h-4 w-4" /> Copy URL
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => sendViaWhatsApp(lead.phone, lead.inviteUrl!)}>
                                <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleResendEmail(lead.id)}>
                                <Mail className="mr-2 h-4 w-4" /> Resend Email
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => window.open(lead.inviteUrl, '_blank')}>
                                <Eye className="mr-2 h-4 w-4" /> Preview Link
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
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

      {confirmLead && (
        <AdminLeadConfirmModal
          lead={confirmLead}
          open={!!confirmLead}
          onOpenChange={(open) => { if (!open) setConfirmLead(null); }}
          onConfirm={handleConfirmAndInvite}
          isPending={confirmMutation.isPending}
        />
      )}
    </>
  );
}
