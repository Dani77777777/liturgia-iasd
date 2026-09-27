'use client';

import { ReactNode } from 'react';
import {
    DndContext,
    DragEndEvent,
    KeyboardSensor,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    SortableContext,
    arrayMove,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from '@/lib/dnd';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

type Id = string | number;

/** Drag handle: pass the `handle` props given to renderItem. */
export function DragHandle({ handle, className }: { handle: HandleProps; className?: string }) {
    return (
        <button
            type="button"
            aria-label="Arrastar para reordenar"
            className={cn("cursor-grab active:cursor-grabbing touch-none text-muted-foreground hover:text-foreground p-1 rounded", className)}
            {...handle.attributes}
            {...handle.listeners}
        >
            <GripVertical className="h-5 w-5" />
        </button>
    );
}

export interface HandleProps {
    attributes: ReturnType<typeof useSortable>['attributes'];
    listeners: ReturnType<typeof useSortable>['listeners'];
}

function SortableRow({ id, children }: { id: Id; children: (handle: HandleProps, isDragging: boolean) => ReactNode }) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    return (
        <div
            ref={setNodeRef}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            className={cn("relative", isDragging && "z-20 opacity-90 shadow-xl")}
        >
            {children({ attributes, listeners }, isDragging)}
        </div>
    );
}

interface Props<T> {
    items: T[];
    getId: (item: T) => Id;
    /** Receives the reordered array. */
    onReorder: (items: T[]) => void;
    renderItem: (item: T, index: number, handle: HandleProps, isDragging: boolean) => ReactNode;
    className?: string;
}

/** Vertical list reorderable by dragging a handle (mouse, touch or keyboard). */
export function SortableList<T>({ items, getId, onReorder, renderItem, className }: Props<T>) {
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    const onDragEnd = ({ active, over }: DragEndEvent) => {
        if (!over || active.id === over.id) return;
        const from = items.findIndex(i => getId(i) === active.id);
        const to = items.findIndex(i => getId(i) === over.id);
        if (from === -1 || to === -1) return;
        onReorder(arrayMove(items, from, to));
    };

    return (
        <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={onDragEnd}>
            <SortableContext items={items.map(getId)} strategy={verticalListSortingStrategy}>
                <div className={className}>
                    {items.map((item, index) => (
                        <SortableRow key={getId(item)} id={getId(item)}>
                            {(handle, isDragging) => renderItem(item, index, handle, isDragging)}
                        </SortableRow>
                    ))}
                </div>
            </SortableContext>
        </DndContext>
    );
}
