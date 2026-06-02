'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Loader2, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';

import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { apiGet, apiPost, apiPut, apiDelete } from '@/lib/api';
import { formatCurrencyPKR } from '@/lib/formatters';
import toast from 'react-hot-toast';

type PlanDef = Record<string, unknown>;

const FIELDS = [
  'monthlyPrice', 'yearlyPrice', 'lifetimePrice',
  'monthlyOrderLimit', 'maxBanners', 'maxMenuItems', 'maxCategories',
  'maxInventoryItems', 'maxOrdersPerDay', 'maxTeamMembers',
];

// Price fields must be >= 0. Limit fields may be -1 (unlimited) or >= 0.
const PRICE_FIELDS = ['monthlyPrice', 'yearlyPrice', 'lifetimePrice'];

const FIELD_LABELS: Record<string, string> = {
  monthlyPrice: 'Monthly Price',
  yearlyPrice: 'Yearly Price',
  lifetimePrice: 'Lifetime Price',
  monthlyOrderLimit: 'Monthly Order Limit',
  maxBanners: 'Max Banners',
  maxMenuItems: 'Max Menu Items',
  maxCategories: 'Max Categories',
  maxInventoryItems: 'Max Inventory Items',
  maxOrdersPerDay: 'Max Orders / Day',
  maxTeamMembers: 'Max Team Members',
};

const BOOL_FIELDS = [
  { key: 'popular', label: 'Popular / Recommended' },
  { key: 'pushNotifications', label: 'Push Notifications' },
  { key: 'onlinePayments', label: 'Online Payments' },
  { key: 'advancedReports', label: 'Advanced Reports' },
  { key: 'loyaltyProgram', label: 'Loyalty Program' },
];

const EMPTY_FORM: Record<string, unknown> = Object.fromEntries(
  [...FIELDS, ...BOOL_FIELDS.map((f) => f.key), 'description'].map((k) => [k, k.startsWith('max') || k.startsWith('monthly') ? 0 : k === 'onlinePayments' ? true : false])
);

export default function ManagePlansPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({ ...EMPTY_FORM });
  const [creating, setCreating] = useState(false);

  const { data: plans, isLoading } = useQuery<PlanDef[]>({
    queryKey: ['plan-definitions'],
    queryFn: () => apiGet<PlanDef[]>('/plans/definitions'),
  });

  const upsertMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      editing ? apiPut(`/plans/definitions/${id}`, data) : apiPost('/plans/definitions', { id, ...data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plan-definitions'] });
      setEditing(null);
      setCreating(false);
      setForm({ ...EMPTY_FORM });
      toast.success(editing ? 'Plan updated' : 'Plan created');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/plans/definitions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plan-definitions'] });
      toast.success('Plan deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const setVal = (key: string, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const startEdit = (plan: PlanDef) => {
    setEditing(plan.id as string);
    setForm({ ...plan });
    setCreating(false);
  };

  const startCreate = () => {
    setCreating(true);
    setEditing(null);
    setForm({ id: '', ...EMPTY_FORM });
  };

  const cancel = () => {
    setEditing(null);
    setCreating(false);
    setForm({ ...EMPTY_FORM });
  };

  const save = () => {
    const id = (form.id as string)?.trim();
    if (!id) { toast.error('Plan ID is required'); return; }
    if (creating && !/^[a-z0-9_-]+$/.test(id)) {
      toast.error('Plan ID may only contain lowercase letters, numbers, hyphens and underscores');
      return;
    }
    if (!(form.name as string)?.trim()) { toast.error('Plan name is required'); return; }

    // Validate numeric fields: reject NaN; prices must be >= 0;
    // limit fields allow -1 (unlimited) but no other negatives.
    for (const key of FIELDS) {
      const value = Number(form[key]);
      if (!Number.isFinite(value)) {
        toast.error(`${FIELD_LABELS[key]} must be a valid number`);
        return;
      }
      if (PRICE_FIELDS.includes(key) && value < 0) {
        toast.error(`${FIELD_LABELS[key]} cannot be negative`);
        return;
      }
      if (!PRICE_FIELDS.includes(key) && value < -1) {
        toast.error(`${FIELD_LABELS[key]} must be -1 (unlimited) or 0 or greater`);
        return;
      }
    }

    const { id: _id, createdAt, updatedAt, ...data } = form;
    // Coerce all numeric fields so the API never receives NaN / strings.
    for (const key of FIELDS) data[key] = Number(form[key]);
    upsertMutation.mutate({ id, data });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Manage Plans</h1>
          <p className="text-muted-foreground">Create, edit, and delete subscription plan definitions.</p>
        </div>
        <Button onClick={startCreate} disabled={creating}>
          <Plus className="h-4 w-4 mr-1" /> New Plan
        </Button>
      </div>

      {/* Edit / Create form */}
      {(editing || creating) && (
        <Card>
          <CardHeader>
            <CardTitle>{editing ? 'Edit Plan' : 'Create New Plan'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {creating && (
              <div className="space-y-1">
                <Label>Plan ID</Label>
                <Input value={form.id as string} onChange={(e) => setVal('id', e.target.value)} placeholder="e.g. monthly" />
                <p className="text-xs text-muted-foreground">Unique identifier — cannot be changed later</p>
              </div>
            )}

            <div className="space-y-1">
              <Label>Name</Label>
              <Input value={form.name as string} onChange={(e) => setVal('name', e.target.value)} placeholder="Monthly" />
            </div>

            <div className="space-y-1">
              <Label>Description</Label>
              <Input value={form.description as string} onChange={(e) => setVal('description', e.target.value)} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {FIELDS.map((key) => (
                <div key={key} className="space-y-1">
                  <Label>{FIELD_LABELS[key]}</Label>
                  <Input
                    type="number"
                    min={PRICE_FIELDS.includes(key) ? 0 : -1}
                    value={(form[key] ?? '') as string | number}
                    onChange={(e) => setVal(key, e.target.value === '' ? '' : Number(e.target.value))}
                  />
                  {!PRICE_FIELDS.includes(key) && (
                    <p className="text-[11px] text-muted-foreground">Use -1 for unlimited</p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-6">
              {BOOL_FIELDS.map((f) => (
                <div key={f.key} className="flex items-center gap-2">
                  <Switch checked={!!form[f.key]} onCheckedChange={(v) => setVal(f.key, v)} />
                  <Label className="text-sm">{f.label}</Label>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Button onClick={save} disabled={upsertMutation.isPending}>
                <Save className="h-4 w-4 mr-1" /> {editing ? 'Update' : 'Create'}
              </Button>
              <Button variant="outline" onClick={cancel}><X className="h-4 w-4 mr-1" /> Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid gap-4">
          {(plans ?? []).map((plan) => (
            <Card key={plan.id as string}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg">{plan.name as string}</CardTitle>
                    <p className="text-xs text-muted-foreground font-mono">ID: {plan.id as string}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => startEdit(plan)}>
                      <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm" disabled={deleteMutation.isPending}>
                          <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete “{plan.name as string}” plan?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This permanently deletes the plan definition and cannot be undone.
                            Shops currently on this plan must be reassigned first, or the
                            deletion will be rejected.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteMutation.mutate(plan.id as string)}>
                            Delete plan
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                  <span>{formatCurrencyPKR(Number(plan.monthlyPrice))}/mo</span>
                  {Number(plan.yearlyPrice) > 0 && <span>{formatCurrencyPKR(Number(plan.yearlyPrice))}/yr</span>}
                  {Number(plan.lifetimePrice) > 0 && <span>{formatCurrencyPKR(Number(plan.lifetimePrice))} lifetime</span>}
                  <span className="text-muted-foreground">·</span>
                  <span>Priority: {plan.priority as number}</span>
                  <span className="text-muted-foreground">·</span>
                  <span>Orders: {plan.monthlyOrderLimit as number}</span>
                  {!!plan.popular && <span className="text-primary font-medium">Popular</span>}
                </div>
              </CardContent>
            </Card>
          ))}
          {(!plans || plans.length === 0) && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No plans defined. Click &quot;New Plan&quot; to create one.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
