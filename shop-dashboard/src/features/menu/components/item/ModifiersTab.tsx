'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, GripVertical, Loader2, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useModifierGroups } from '@/src/features/menu/hooks/useModifierGroups';
import { modifierGroupService } from '@/src/features/menu/services/modifierGroupService';
import type { IngredientLibraryItem, ModifierGroup, ModifierOption } from '@/src/features/menu/types';

interface ModifiersTabProps {
  menuItemId: string | null;
}

function IngredientPickerSelect({
  library,
  value,
  onSelect,
}: {
  library: IngredientLibraryItem[];
  value: string | null | undefined;
  onSelect: (item: IngredientLibraryItem | null) => void;
}) {
  const [search, setSearch] = useState('');
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return library.slice(0, 25);
    return library
      .filter(
        (ing) =>
          ing.nameEn.toLowerCase().includes(q) ||
          ing.nameUr.toLowerCase().includes(q) ||
          ing.slug.toLowerCase().includes(q),
      )
      .slice(0, 25);
  }, [library, search]);

  return (
    <div className="flex items-center gap-1.5 min-w-[155px]">
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter photo..."
        className="h-8 text-xs w-24"
      />
      <select
        value={value ?? ''}
        onChange={(e) => {
          const picked = library.find((i) => i.id === e.target.value) ?? null;
          onSelect(picked);
        }}
        aria-label="Link ingredient photo"
        className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground max-w-[140px]"
      >
        <option value="">No photo (icon)</option>
        {filtered.map((ing) => (
          <option key={ing.id} value={ing.id}>
            {ing.nameEn}
          </option>
        ))}
      </select>
    </div>
  );
}

// ── Inline new-group form ────────────────────────────────────────────────────

function NewGroupForm({
  menuItemId,
  library,
  onDone,
}: {
  menuItemId: string;
  library: IngredientLibraryItem[];
  onDone: () => void;
}) {
  const { createGroup } = useModifierGroups(menuItemId);
  const [name, setName]           = useState('');
  const [isRequired, setRequired] = useState(false);
  const [maxSelect, setMaxSelect] = useState(1);
  const [options, setOptions]     = useState<Array<{ name: string; priceAdjustment: number; ingredientId: string | null }>>([
    { name: '', priceAdjustment: 0, ingredientId: null },
  ]);
  const [saving, setSaving]       = useState(false);
  const [error, setError]         = useState('');

  const addOption = () => setOptions((prev) => [...prev, { name: '', priceAdjustment: 0, ingredientId: null }]);

  const removeOption = (i: number) =>
    setOptions((prev) => prev.filter((_, idx) => idx !== i));

  const setOption = (
    i: number,
    field: 'name' | 'priceAdjustment' | 'ingredientId',
    value: string | number | null,
  ) => setOptions((prev) => prev.map((o, idx) => idx === i ? { ...o, [field]: value } : o));

  const handleSave = async () => {
    if (!name.trim()) return setError('Group name is required');
    const filledOptions = options.filter((o) => o.name.trim());
    if (filledOptions.length === 0) return setError('At least one option with a name is required');
    setError('');
    setSaving(true);
    try {
      await createGroup.mutateAsync({
        name:       name.trim(),
        isRequired,
        minSelect:  isRequired ? 1 : 0,
        maxSelect,
        options:    filledOptions.map((o, idx) => ({
          name:            o.name.trim(),
          priceAdjustment: o.priceAdjustment,
          isDefault:       idx === 0,
          isAvailable:     true,
          sortOrder:       idx,
          ingredientId:    o.ingredientId ?? null,
        })),
      });
      onDone();
    } catch (e: any) {
      setError(e?.response?.data?.message ?? 'Failed to save group');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border border-primary/30 rounded-xl p-4 space-y-4 bg-primary/[0.02]">
      <h4 className="text-sm font-bold text-foreground">New Modifier Group</h4>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Group Name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Crust Type, Extra Toppings, Size"
            className="h-9 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Max Selections</label>
          <Input
            type="number"
            min={1}
            max={20}
            value={maxSelect}
            onChange={(e) => setMaxSelect(Math.max(1, Number(e.target.value)))}
            className="h-9 text-sm w-24"
          />
          <p className="text-[10px] text-muted-foreground">1 = radio (pick one), &gt;1 = checkboxes</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Switch checked={isRequired} onCheckedChange={setRequired} id="required-toggle" />
        <label htmlFor="required-toggle" className="text-sm text-foreground cursor-pointer select-none">
          Required — customer must pick at least one
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Options</label>
          <Button type="button" variant="ghost" size="sm" onClick={addOption} className="h-7 text-xs gap-1">
            <Plus className="h-3 w-3" /> Add option
          </Button>
        </div>
        {options.map((opt, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0" />
            <Input
              value={opt.name}
              onChange={(e) => setOption(i, 'name', e.target.value)}
              placeholder={`Option ${i + 1} name`}
              className="h-8 text-sm flex-1 min-w-[120px]"
            />
            <IngredientPickerSelect
              library={library}
              value={opt.ingredientId}
              onSelect={(picked) => {
                setOption(i, 'ingredientId', picked?.id ?? null);
                if (picked && !opt.name.trim()) setOption(i, 'name', picked.nameEn);
              }}
            />
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-xs text-muted-foreground">+PKR</span>
              <Input
                type="number"
                min={-9999}
                value={opt.priceAdjustment}
                onChange={(e) => setOption(i, 'priceAdjustment', Number(e.target.value))}
                className="h-8 text-sm w-20"
              />
            </div>
            {options.length > 1 && (
              <button
                type="button"
                onClick={() => removeOption(i)}
                className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <div className="flex gap-2 justify-end">
        <Button type="button" variant="outline" size="sm" onClick={onDone} disabled={saving}>Cancel</Button>
        <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
          Save Group
        </Button>
      </div>
    </div>
  );
}

// ── Existing group card (collapsible) ────────────────────────────────────────

function GroupCard({
  group,
  menuItemId,
  library,
}: {
  group: ModifierGroup;
  menuItemId: string;
  library: IngredientLibraryItem[];
}) {
  const { updateGroup, removeGroup, addOption, updateOption, removeOption } = useModifierGroups(menuItemId);
  const [expanded, setExpanded] = useState(false);
  const [addingOption, setAddingOption] = useState(false);
  const [newOptionName, setNewOptionName]   = useState('');
  const [newOptionPrice, setNewOptionPrice] = useState(0);
  const [newOptionIngredientId, setNewOptionIngredientId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleToggleActive = async () => {
    await updateGroup.mutateAsync({ groupId: group.id, payload: { isActive: !group.isActive } });
  };

  const handleDelete = async () => {
    setDeleting(true);
    try { await removeGroup.mutateAsync(group.id); }
    finally { setDeleting(false); }
  };

  const handleAddOption = async () => {
    if (!newOptionName.trim()) return;
    setSaving(true);
    try {
      await addOption.mutateAsync({
        groupId: group.id,
        payload: {
          name:            newOptionName.trim(),
          priceAdjustment: newOptionPrice,
          isDefault:       false,
          isAvailable:     true,
          sortOrder:       group.options.length,
          ingredientId:    newOptionIngredientId,
        },
      });
      setNewOptionName('');
      setNewOptionPrice(0);
      setNewOptionIngredientId(null);
      setAddingOption(false);
    } finally { setSaving(false); }
  };

  const handleToggleOption = async (opt: ModifierOption) => {
    await updateOption.mutateAsync({
      groupId:  group.id,
      optionId: opt.id,
      payload:  { isAvailable: !opt.isAvailable },
    });
  };

  const handleDeleteOption = async (optionId: string) => {
    await removeOption.mutateAsync({ groupId: group.id, optionId });
  };

  return (
    <div className={cn(
      'border rounded-xl overflow-hidden transition-colors',
      group.isActive ? 'border-border/50 bg-card' : 'border-border/30 bg-muted/20',
    )}>
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3">
        <button type="button" onClick={() => setExpanded(!expanded)} className="flex-1 flex items-center gap-2 text-left min-w-0">
          {expanded ? <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />}
          <div className="min-w-0">
            <p className={cn('text-sm font-semibold truncate', !group.isActive && 'text-muted-foreground')}>
              {group.name}
              {group.isRequired && <span className="ml-1.5 text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">Required</span>}
              {group.maxSelect > 1 && <span className="ml-1.5 text-[10px] text-muted-foreground">multi-select</span>}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{group.options.length} option{group.options.length !== 1 ? 's' : ''}</p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <Switch checked={group.isActive} onCheckedChange={handleToggleActive} className="scale-90" />
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-40"
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Options list */}
      {expanded && (
        <div className="border-t border-border/30 px-4 py-3 space-y-2">
          {group.options.map((opt) => (
            <div key={opt.id} className={cn(
              'flex items-center gap-2 py-1.5 px-2 rounded-lg',
              !opt.isAvailable && 'opacity-50',
            )}>
              <GripVertical className="h-4 w-4 text-muted-foreground/30 shrink-0" />
              <span className="text-sm flex-1 truncate">{opt.name}</span>
              {Number(opt.priceAdjustment) !== 0 && (
                <span className={cn(
                  'text-xs font-semibold shrink-0',
                  Number(opt.priceAdjustment) > 0 ? 'text-emerald-600' : 'text-orange-600',
                )}>
                  {Number(opt.priceAdjustment) > 0 ? '+' : ''}PKR {Number(opt.priceAdjustment)}
                </span>
              )}
              <Switch checked={opt.isAvailable} onCheckedChange={() => handleToggleOption(opt)} className="scale-75 shrink-0" />
              <button
                type="button"
                onClick={() => handleDeleteOption(opt.id)}
                className="p-1 rounded hover:bg-destructive/10 text-muted-foreground/50 hover:text-destructive transition-colors shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {/* Add option inline */}
          {addingOption ? (
            <div className="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-border/20">
              <Input
                value={newOptionName}
                onChange={(e) => setNewOptionName(e.target.value)}
                placeholder="Option name"
                className="h-8 text-sm flex-1 min-w-[120px]"
                autoFocus
              />
              <IngredientPickerSelect
                library={library}
                value={newOptionIngredientId}
                onSelect={(picked) => {
                  setNewOptionIngredientId(picked?.id ?? null);
                  if (picked && !newOptionName.trim()) setNewOptionName(picked.nameEn);
                }}
              />
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground">+PKR</span>
                <Input
                  type="number"
                  value={newOptionPrice}
                  onChange={(e) => setNewOptionPrice(Number(e.target.value))}
                  className="h-8 text-sm w-20"
                />
              </div>
              <Button type="button" size="sm" className="h-8 px-3 text-xs" onClick={handleAddOption} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Add'}
              </Button>
              <Button type="button" variant="ghost" size="sm" className="h-8 px-3 text-xs" onClick={() => setAddingOption(false)}>Cancel</Button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAddingOption(true)}
              className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors mt-1 py-1"
            >
              <Plus className="h-3.5 w-3.5" /> Add option
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Tab ─────────────────────────────────────────────────────────────────

export function ModifiersTab({ menuItemId }: ModifiersTabProps) {
  const { groups, isLoading } = useModifierGroups(menuItemId);
  const [showNewForm, setShowNewForm] = useState(false);
  const [library, setLibrary] = useState<IngredientLibraryItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    modifierGroupService
      .listIngredientLibrary()
      .then((items) => {
        if (!cancelled) setLibrary(items);
      })
      .catch(() => {
        // Non-fatal; shops can still create free-text modifier options
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!menuItemId) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
        <Settings2 className="h-10 w-10 text-muted-foreground/20" />
        <p className="text-sm text-muted-foreground">Save the item first to manage modifier groups.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">Modifier Groups</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Add customization options per item — size, crust, toppings, sauce, etc.
          </p>
        </div>
        {!showNewForm && (
          <Button type="button" size="sm" variant="outline" onClick={() => setShowNewForm(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add Group
          </Button>
        )}
      </div>

      {showNewForm && (
        <NewGroupForm menuItemId={menuItemId} library={library} onDone={() => setShowNewForm(false)} />
      )}

      {groups.length === 0 && !showNewForm ? (
        <div className="border-2 border-dashed border-border/40 rounded-xl py-10 text-center space-y-2">
          <Settings2 className="h-8 w-8 text-muted-foreground/20 mx-auto" />
          <p className="text-sm font-medium text-muted-foreground">No modifier groups yet</p>
          <p className="text-xs text-muted-foreground/70 max-w-xs mx-auto">
            Add groups like "Crust Type", "Extra Toppings", or "Sauce" so customers can customise this item.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={() => setShowNewForm(true)} className="mt-2 gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add First Group
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {groups.map((group) => (
            <GroupCard key={group.id} group={group} menuItemId={menuItemId} library={library} />
          ))}
        </div>
      )}
    </div>
  );
}
