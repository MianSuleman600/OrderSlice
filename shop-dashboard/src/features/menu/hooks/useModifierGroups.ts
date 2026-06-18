import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { modifierGroupService } from "../services/modifierGroupService";
import type { ModifierGroup } from "../types";

const qk = (menuItemId: string) => ["modifier-groups", menuItemId];

export function useModifierGroups(menuItemId: string | null) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: qk(menuItemId ?? ""),
    queryFn:  () => modifierGroupService.list(menuItemId!),
    enabled:  !!menuItemId,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: qk(menuItemId ?? "") });

  const createGroup = useMutation({
    mutationFn: (payload: Parameters<typeof modifierGroupService.create>[1]) =>
      modifierGroupService.create(menuItemId!, payload),
    onSuccess: invalidate,
  });

  const updateGroup = useMutation({
    mutationFn: ({ groupId, payload }: { groupId: string; payload: Parameters<typeof modifierGroupService.update>[2] }) =>
      modifierGroupService.update(menuItemId!, groupId, payload),
    onSuccess: invalidate,
  });

  const removeGroup = useMutation({
    mutationFn: (groupId: string) => modifierGroupService.remove(menuItemId!, groupId),
    onSuccess: invalidate,
  });

  const addOption = useMutation({
    mutationFn: ({ groupId, payload }: { groupId: string; payload: Parameters<typeof modifierGroupService.addOption>[2] }) =>
      modifierGroupService.addOption(menuItemId!, groupId, payload),
    onSuccess: invalidate,
  });

  const updateOption = useMutation({
    mutationFn: ({ groupId, optionId, payload }: { groupId: string; optionId: string; payload: Parameters<typeof modifierGroupService.updateOption>[3] }) =>
      modifierGroupService.updateOption(menuItemId!, groupId, optionId, payload),
    onSuccess: invalidate,
  });

  const removeOption = useMutation({
    mutationFn: ({ groupId, optionId }: { groupId: string; optionId: string }) =>
      modifierGroupService.removeOption(menuItemId!, groupId, optionId),
    onSuccess: invalidate,
  });

  return {
    groups:        (query.data ?? []) as ModifierGroup[],
    isLoading:     query.isLoading,
    createGroup,
    updateGroup,
    removeGroup,
    addOption,
    updateOption,
    removeOption,
  };
}
