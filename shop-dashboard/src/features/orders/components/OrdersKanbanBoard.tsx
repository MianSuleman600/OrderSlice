'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/utils';
import { Order, OrderStatus } from '../schemas/orderSchemas';
import { formatPKR, getOrderTypeLabel } from '../utils/orderUtils';
import { canTransition, getPrimaryNextStatus } from '../utils/orderTransitions';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  ShoppingBag,
  Clock,
  ChefHat,
  PackageCheck,
  Bike,
  CheckCircle2,
  GripVertical,
  Phone,
  MoreHorizontal,
  Eye,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OrderSlaTimer } from './OrderSlaTimer';

interface OrdersKanbanBoardProps {
  orders: Order[];
  onStatusChange: (orderId: string, newStatus: OrderStatus) => void;
  isUpdatingOrder?: boolean;
  currentUpdatingOrder?: string;
  onViewDetails: (id: string) => void;
}

type ColumnId = 'new' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';

interface Column {
  id: ColumnId;
  title: string;
  icon: React.ElementType;
  color: string;
  borderColor: string;
  statuses: OrderStatus[];
}

const COLUMNS: Column[] = [
  { id: 'new', title: 'New Orders', icon: ShoppingBag, color: 'bg-blue-500', borderColor: 'border-blue-500/30', statuses: ['new'] },
  { id: 'accepted', title: 'Confirmed', icon: Clock, color: 'bg-amber-500', borderColor: 'border-amber-500/30', statuses: ['accepted'] },
  { id: 'preparing', title: 'Preparing', icon: ChefHat, color: 'bg-orange-500', borderColor: 'border-orange-500/30', statuses: ['preparing'] },
  { id: 'ready', title: 'Ready', icon: PackageCheck, color: 'bg-emerald-500', borderColor: 'border-emerald-500/30', statuses: ['ready', 'dispatched'] },
  { id: 'completed', title: 'Completed', icon: CheckCircle2, color: 'bg-purple-500', borderColor: 'border-purple-500/30', statuses: ['delivered'] },
  { id: 'cancelled', title: 'Cancelled', icon: X, color: 'bg-red-500', borderColor: 'border-red-500/30', statuses: ['cancelled'] },
];

const STATUS_TO_COLUMN: Record<OrderStatus, ColumnId> = {
  new: 'new',
  accepted: 'accepted',
  preparing: 'preparing',
  ready: 'ready',
  dispatched: 'ready',
  delivered: 'completed',
  cancelled: 'cancelled',
};

function getNextStatus(currentStatus: OrderStatus): OrderStatus | null {
  const flow: Record<OrderStatus, OrderStatus | null> = {
    new: 'accepted',
    accepted: 'preparing',
    preparing: 'ready',
    ready: 'dispatched',
    dispatched: 'delivered',
    delivered: null,
    cancelled: null,
  };
  return flow[currentStatus];
}

interface SortableOrderCardProps {
  order: Order;
  onStatusChange: (orderId: string, newStatus: OrderStatus) => void;
  isUpdating: boolean;
  onViewDetails: (id: string) => void;
}

function SortableOrderCard({ order, onStatusChange, isUpdating, onViewDetails }: SortableOrderCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: order.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const timeSinceCreated = useMemo(() => {
    const created = new Date(order.createdAt || `${order.date} ${order.time}`);
    const now = new Date();
    const diffMs = now.getTime() - created.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${Math.floor(diffHours / 24)}d ago`;
  }, [order.createdAt, order.date, order.time]);

  const nextStatus = getNextStatus(order.status);
  const isUrgent = ['new', 'accepted'].includes(order.status) && 
    (Date.now() - new Date(order.createdAt || '').getTime()) > 15 * 60 * 1000;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative rounded-xl border bg-card p-3 shadow-sm transition-all',
        isDragging ? 'opacity-50 shadow-2xl scale-105 z-50' : 'hover:shadow-md',
        isUrgent && 'border-red-500/50 animate-pulse',
        isUpdating && 'opacity-60'
      )}
    >
      {/* Drag Handle — keyboard operable so KeyboardSensor can start a drag */}
      <div
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        aria-label={`Move order #${order.id.slice(-6).toUpperCase()}`}
        className="absolute left-1 top-1/2 -translate-y-1/2 cursor-grab rounded p-1 text-muted-foreground/30 outline-none transition-colors group-hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:text-muted-foreground"
      >
        <GripVertical className="h-4 w-4" />
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2 pl-5">
        <div>
          <span className="font-mono text-xs font-black text-foreground/80">
            #{order.id.slice(-6).toUpperCase()}
          </span>
          <span className={cn(
            'ml-2 text-[9px] font-black uppercase px-1.5 py-0.5 rounded',
            order.orderType === 'delivery' 
              ? 'bg-blue-500/10 text-blue-600' 
              : 'bg-emerald-500/10 text-emerald-600'
          )}>
            {getOrderTypeLabel(order.orderType)}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {isUrgent && (
            <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          )}
          <OrderSlaTimer
            createdAt={order.createdAt}
            date={order.date}
            time={order.time}
            status={order.status}
          />
          <span className="text-[10px] font-medium text-muted-foreground">
            {timeSinceCreated}
          </span>
        </div>
      </div>

      {/* Customer */}
      <div className="mb-2 pl-5">
        <p className="text-sm font-bold text-foreground truncate">{order.customerName}</p>
        {order.needsShopConfirmation && <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">Call to confirm</p>}
        {order.isCustomerNoShow && <p className="text-xs font-semibold text-destructive">Customer no-show</p>}
        {order.needsShopConfirmation && order.recipientPhone && order.recipientPhone !== order.customerPhone && (
          <a className="block text-xs underline" href={`tel:${order.recipientPhone}`}>Recipient: {order.recipientPhone}</a>
        )}
        {order.customerPhone && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Phone className="h-2.5 w-2.5" />
            {order.customerPhone}
          </div>
        )}
      </div>

      {/* Items Preview */}
      <div className="mb-2 pl-5">
        <p className="text-xs text-muted-foreground truncate">
          {order.items.map(i => i.name).join(', ')}
        </p>
        <p className="text-[10px] text-muted-foreground">
          {order.items.length} item{order.items.length !== 1 ? 's' : ''}
        </p>
      </div>

      {/* Customer Special Notes (Kitchen Alert) */}
      {(order.notes || order.items.some((i) => i.notes)) && (
        <div className="mb-2.5 ml-5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200 space-y-0.5">
          {order.notes && <p className="line-clamp-2">Note: {order.notes}</p>}
          {order.items
            .filter((i) => i.notes)
            .map((i) => (
              <p key={i.id} className="line-clamp-2">
                {i.name}: {i.notes}
              </p>
            ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 pl-5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-black text-foreground">
            {formatPKR(order.amount)}
          </span>
          {order.paymentType !== 'cash' && (
            <span className={cn(
              'rounded-full px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider',
              order.paymentStatus === 'paid'
                ? 'bg-green-100 text-green-700'
                : 'bg-amber-100 text-amber-700'
            )}>
              {order.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-lg"
            onClick={() => onViewDetails(order.id)}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {nextStatus && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-[10px] font-black uppercase tracking-wider"
              onClick={() => onStatusChange(order.id, nextStatus)}
              disabled={isUpdating}
            >
              {nextStatus === 'accepted' && 'Accept'}
              {nextStatus === 'preparing' && 'Start'}
              {nextStatus === 'ready' && 'Ready'}
              {nextStatus === 'dispatched' && 'Dispatch'}
              {nextStatus === 'delivered' && 'Complete'}
            </Button>
          )}
        </div>
      </div>

      {/* Status Indicator */}
      <div className={cn(
        'absolute left-0 top-3 bottom-3 w-1 rounded-r-full',
        order.status === 'new' ? 'bg-blue-500' :
        order.status === 'accepted' ? 'bg-amber-500' :
        order.status === 'preparing' ? 'bg-orange-500' :
        order.status === 'ready' || order.status === 'dispatched' ? 'bg-emerald-500' :
        'bg-purple-500'
      )} />
    </div>
  );
}

function OrderCardOverlay({ order }: { order: Order }) {
  return (
    <div className="rounded-xl border bg-card p-3 shadow-2xl opacity-90 rotate-2">
      <span className="font-mono text-xs font-black">
        #{order.id.slice(-6).toUpperCase()}
      </span>
      <p className="text-sm font-bold truncate">{order.customerName}</p>
      <p className="text-xs text-muted-foreground">{order.items.length} items</p>
    </div>
  );
}

interface KanbanColumnProps {
  column: Column;
  orders: Order[];
  onStatusChange: (orderId: string, newStatus: OrderStatus) => void;
  isUpdatingOrder?: boolean;
  currentUpdatingOrder?: string;
  onViewDetails: (id: string) => void;
  /** True while a drag is in progress and this column is NOT a valid drop target. */
  isInvalidTarget?: boolean;
}

function KanbanColumn({
  column,
  orders,
  onStatusChange,
  isUpdatingOrder,
  currentUpdatingOrder,
  onViewDetails,
  isInvalidTarget,
}: KanbanColumnProps) {
  const Icon = column.icon;

  return (
    <div
      className={cn(
        'flex flex-col min-w-[280px] max-w-[320px] flex-1 transition-opacity',
        isInvalidTarget && 'opacity-40 pointer-events-none'
      )}
    >
      {/* Column Header */}
      <div className={cn(
        'flex items-center gap-2 px-3 py-2.5 rounded-t-xl border-x border-t',
        column.borderColor,
        'bg-muted/30'
      )}>
        <div className={cn('p-1.5 rounded-lg', column.color)}>
          <Icon className="h-4 w-4 text-white" />
        </div>
        <span className="text-xs font-black uppercase tracking-wider text-foreground">
          {column.title}
        </span>
        <span className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-card border text-[10px] font-black">
          {orders.length}
        </span>
      </div>

      {/* Column Content */}
      <div className={cn(
        'flex-1 rounded-b-xl border-x border-b bg-muted/10 p-2 space-y-2 min-h-[200px]',
        column.borderColor
      )}>
        <SortableContext
          items={orders.map(o => o.id)}
          strategy={verticalListSortingStrategy}
        >
          {orders.length > 0 ? (
            orders.map(order => (
              <SortableOrderCard
                key={order.id}
                order={order}
                onStatusChange={onStatusChange}
                isUpdating={!!(isUpdatingOrder && currentUpdatingOrder === order.id)}
                onViewDetails={onViewDetails}
              />
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Icon className="h-8 w-8 text-muted-foreground/30 mb-2" />
              <p className="text-xs font-medium text-muted-foreground">No orders</p>
            </div>
          )}
        </SortableContext>
      </div>
    </div>
  );
}

export function OrdersKanbanBoard({
  orders,
  onStatusChange,
  isUpdatingOrder,
  currentUpdatingOrder,
  onViewDetails,
}: OrdersKanbanBoardProps) {
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const ordersByColumn = useMemo(() => {
    const grouped: Record<ColumnId, Order[]> = {
      new: [],
      accepted: [],
      preparing: [],
      ready: [],
      completed: [],
      cancelled: [],
    };

    orders.forEach(order => {
      const columnId = STATUS_TO_COLUMN[order.status];
      if (columnId) {
        grouped[columnId].push(order);
      }
    });

    Object.keys(grouped).forEach(key => {
      const col = key as ColumnId;
      grouped[col].sort((a, b) => {
        const dateA = new Date(a.createdAt || `${a.date} ${a.time}`).getTime();
        const dateB = new Date(b.createdAt || `${b.date} ${b.time}`).getTime();
        return dateA - dateB;
      });
    });

    return grouped;
  }, [orders]);

  // The status of the card currently being dragged — drives valid-target highlighting.
  const activeStatus = activeOrder?.status ?? null;

  /**
   * Whether dropping the active card on `column` would be a valid transition.
   * A column is a valid target if it is the card's own column (no-op) or if
   * canTransition() allows moving to (any of) the column's mapped statuses.
   */
  const isValidTargetColumn = useCallback(
    (column: Column): boolean => {
      if (!activeStatus) return true;
      if (STATUS_TO_COLUMN[activeStatus] === column.id) return true;
      return column.statuses.some((s) => canTransition(activeStatus, s));
    },
    [activeStatus]
  );

  const handleDragStart = (event: DragStartEvent) => {
    const order = orders.find(o => o.id === event.active.id);
    if (order) setActiveOrder(order);
  };

  const handleDragCancel = () => setActiveOrder(null);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveOrder(null);

    if (!over) return;

    const draggedOrder = orders.find(o => o.id === active.id);
    if (!draggedOrder) return;

    const activeColumnId = STATUS_TO_COLUMN[draggedOrder.status];
    let targetColumnId: ColumnId | null = null;

    if (COLUMNS.some(c => c.id === over.id)) {
      targetColumnId = over.id as ColumnId;
    } else {
      const overOrder = orders.find(o => o.id === over.id);
      if (overOrder) {
        targetColumnId = STATUS_TO_COLUMN[overOrder.status];
      }
    }

    if (!targetColumnId || targetColumnId === activeColumnId) return;

    const targetColumn = COLUMNS.find(c => c.id === targetColumnId);
    if (!targetColumn || targetColumn.statuses.length === 0) return;

    const newStatus = targetColumn.statuses[0];
    if (!newStatus || newStatus === draggedOrder.status) return;

    // Invalid-drop prevention: reject BEFORE firing the mutation if the shared
    // transitions module says this move isn't allowed (backend would reject it too).
    if (!canTransition(draggedOrder.status, newStatus)) return;

    onStatusChange(draggedOrder.id, newStatus);
  };

  // Screen-reader announcements for keyboard drag-and-drop.
  const announcements = {
    onDragStart({ active }: { active: { id: string | number } }) {
      const o = orders.find(ord => ord.id === active.id);
      return o ? `Picked up order #${o.id.slice(-6).toUpperCase()}.` : undefined;
    },
    onDragOver({ over }: { over: { id: string | number } | null }) {
      if (!over) return undefined;
      const col = COLUMNS.find(c => c.id === over.id);
      return col ? `Over ${col.title} column.` : undefined;
    },
    onDragEnd({ active, over }: { active: { id: string | number }; over: { id: string | number } | null }) {
      const o = orders.find(ord => ord.id === active.id);
      const shortId = o ? `#${o.id.slice(-6).toUpperCase()}` : '';
      if (!over) return `Order ${shortId} dropped. No change.`;
      const col = COLUMNS.find(c => c.id === over.id);
      return col ? `Order ${shortId} dropped on ${col.title}.` : `Order ${shortId} dropped.`;
    },
    onDragCancel({ active }: { active: { id: string | number } }) {
      const o = orders.find(ord => ord.id === active.id);
      return `Move of order ${o ? `#${o.id.slice(-6).toUpperCase()}` : ''} cancelled.`;
    },
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      accessibility={{ announcements }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex gap-3 overflow-x-auto pb-4 scrollbar-thin">
        {COLUMNS.map(column => (
          <KanbanColumn
            key={column.id}
            column={column}
            orders={ordersByColumn[column.id]}
            onStatusChange={onStatusChange}
            isUpdatingOrder={isUpdatingOrder}
            currentUpdatingOrder={currentUpdatingOrder}
            onViewDetails={onViewDetails}
            isInvalidTarget={!!activeOrder && !isValidTargetColumn(column)}
          />
        ))}
      </div>
      <DragOverlay>
        {activeOrder ? <OrderCardOverlay order={activeOrder} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
