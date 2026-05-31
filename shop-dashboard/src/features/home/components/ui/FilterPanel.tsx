'use client';

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SlidersHorizontal, Clock, CheckCircle2, ChefHat, PackageCheck, Bike, CircleCheckBig, Ban, X, Truck, Footprints, UtensilsCrossed, Smartphone } from "lucide-react";

export interface OrderFilters {
  search: string;
  statuses: string[];
  orderTypes: string[];
  paymentTypes: string[];
}

interface FilterPanelProps {
  filters: OrderFilters;
  onFiltersChange: (filters: OrderFilters) => void;
  onClearFilters: () => void;
}

const STATUS_OPTIONS = [
  { value: "new", label: "New", icon: Clock, color: "text-amber-600" },
  { value: "accepted", label: "Accepted", icon: CheckCircle2, color: "text-blue-600" },
  { value: "preparing", label: "Preparing", icon: ChefHat, color: "text-indigo-600" },
  { value: "ready", label: "Ready", icon: PackageCheck, color: "text-emerald-600" },
  { value: "dispatched", label: "Dispatched", icon: Bike, color: "text-purple-600" },
  { value: "delivered", label: "Delivered", icon: CircleCheckBig, color: "text-green-600" },
  { value: "cancelled", label: "Cancelled", icon: Ban, color: "text-red-600" },
];

const ORDER_TYPE_OPTIONS = [
  { value: "delivery", label: "Delivery", icon: Truck },
  { value: "takeaway", label: "Takeaway", icon: Footprints },
  { value: "dine-in", label: "Dine-in", icon: UtensilsCrossed },
  { value: "online", label: "Online", icon: Smartphone },
];

export function FilterPanel({ filters, onFiltersChange, onClearFilters }: FilterPanelProps) {
  const [mounted, setMounted] = useState(false);
  const activeCount = filters.statuses.length + filters.orderTypes.length;

  // ✅ ESLint: set-state-in-effect disabled – runs only once after mount
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const toggleFilter = (key: keyof OrderFilters, value: string) => {
    const current = filters[key] as string[];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onFiltersChange({ ...filters, [key]: next });
  };

  // Prevent hydration mismatch for the Dropdown IDs
  if (!mounted) {
    return (
      <Button variant="outline" className="h-10 gap-2 font-semibold bg-card border-border opacity-50">
        <SlidersHorizontal className="h-4 w-4" />
        <span className="hidden sm:inline">Filters</span>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" aria-label="Filter orders" className="relative h-10 gap-2 font-semibold bg-card border-border">
          <SlidersHorizontal className="h-4 w-4" />
          <span className="hidden sm:inline">Filters</span>
          {activeCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground font-bold">
              {activeCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-2 shadow-xl border-border bg-popover">
        <DropdownMenuLabel className="flex items-center justify-between px-2 py-1.5 text-xs uppercase tracking-wider font-bold opacity-70">
          Order Status
        </DropdownMenuLabel>
        {STATUS_OPTIONS.map((s) => (
          <DropdownMenuCheckboxItem
            key={s.value}
            checked={filters.statuses.includes(s.value)}
            onCheckedChange={() => toggleFilter('statuses', s.value)}
            onSelect={(e) => e.preventDefault()}
            className="cursor-pointer"
          >
            <s.icon className={`mr-2 h-4 w-4 ${s.color}`} />
            <span className="text-sm font-medium">{s.label}</span>
          </DropdownMenuCheckboxItem>
        ))}
        
        <DropdownMenuSeparator className="my-2" />
        
        <DropdownMenuLabel className="px-2 py-1.5 text-xs uppercase tracking-wider font-bold opacity-70">Order Type</DropdownMenuLabel>
        <div className="grid grid-cols-2 gap-1 p-1">
          {ORDER_TYPE_OPTIONS.map((t) => (
            <Button
              key={t.value}
              variant={filters.orderTypes.includes(t.value) ? "default" : "outline"}
              size="sm"
              onClick={() => toggleFilter('orderTypes', t.value)}
              className="h-8 justify-start text-xs gap-2"
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </Button>
          ))}
        </div>
        
        <DropdownMenuSeparator className="my-2" />
        <Button variant="ghost" className="w-full text-xs hover:text-destructive" onClick={onClearFilters}>
          <X className="mr-2 h-3 w-3" /> Reset All Filters
        </Button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}