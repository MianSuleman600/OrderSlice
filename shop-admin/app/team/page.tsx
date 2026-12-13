'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAdminSession } from '@/hooks/useAdminAuth';
import { ADMIN_ACCESS_LABELS, type AdminAccess } from '@/lib/adminAccess';
import { apiGet, apiPatch, extractApiError } from '@/lib/api';

interface TeamMember {
  id: string;
  email: string;
  fullName: string | null;
  access: AdminAccess | null;
}

export default function AdminTeamPage() {
  const { data: session } = useAdminSession();
  const queryClient = useQueryClient();
  const queryKey = ['admin-team'];
  const team = useQuery({ queryKey, queryFn: () => apiGet<TeamMember[]>('/team') });
  const changeAccess = useMutation({
    mutationFn: ({ id, access }: { id: string; access: AdminAccess | null }) =>
      apiPatch<Pick<TeamMember, 'id' | 'access'>>(`/team/${id}`, { access }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      toast.success('Admin access updated');
    },
    onError: error => toast.error(extractApiError(error)),
  });

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Admin Team</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage access for existing platform staff.</p>
      </div>
      {team.isPending && <p role="status">Loading admin accounts…</p>}
      {team.isError && <div role="alert">
        <p>{extractApiError(team.error)}</p>
        <button type="button" className="underline" onClick={() => void team.refetch()}>Try again</button>
      </div>}
      {team.data?.length === 0 && <p className="text-sm text-muted-foreground">No admin accounts found.</p>}
      {team.data && team.data.length > 0 && <ul className="divide-y rounded-xl border bg-card px-4">
        {team.data.map(member => (
          <li key={member.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0 break-words">
              <p className="font-semibold">{member.fullName || member.email}</p>
              {member.fullName && <p className="text-sm text-muted-foreground">{member.email}</p>}
            </div>
            <Select
              value={member.access ?? 'disabled'}
              disabled={member.id === session?.id || changeAccess.isPending}
              onValueChange={(access: AdminAccess | 'disabled') => changeAccess.mutate({ id: member.id, access: access === 'disabled' ? null : access })}
            >
              <SelectTrigger className="w-44" aria-label={`Access for ${member.email}`}><SelectValue placeholder="Access unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="disabled">Access disabled</SelectItem>
                {Object.entries(ADMIN_ACCESS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </li>
        ))}
      </ul>}
    </section>
  );
}
