'use client';

import { Category } from '@/src/features/menu/types';
import { Card } from '@/components/ui/card';
import { Edit2, Trash2, Package, ChevronRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AppImage } from '@/src/components/media/AppImage';

interface CategoryCardProps {
  category: Category;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

export function CategoryCard({ category, onEdit, onDelete }: CategoryCardProps) {
  const router = useRouter();

  const handleCardClick = () => {
    router.push(`/dashboard/menu/${category.id}`);
  };

  return (
    <Card
      className="group relative h-[360px] w-full overflow-hidden border-none bg-black rounded-xl cursor-pointer shadow-2xl transition-all duration-500"
      onClick={handleCardClick}
    >
      {/* IMAGE SECTION - 82% Height */}
      <div className="relative h-[82%] w-full overflow-hidden bg-zinc-900">
        {(category.image?.src || category.imageUrl) ? (
          <AppImage image={category.image ?? category.imageUrl} alt={category.name} fill
            sizes="(min-width: 1280px) 260px, (min-width: 768px) 30vw, 45vw"
            imageClassName="z-0 transition-transform duration-700 ease-out group-hover:scale-110 opacity-80 group-hover:opacity-100" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Package className="h-12 w-12 text-zinc-800" />
          </div>
        )}
        
        {/* GRADIENT LAYER - Fixed Z-Index to stay above scaling image */}
        <div className="absolute inset-0 z-10 bg-linear-to-t from-black via-black/30 to-transparent pointer-events-none" />

        {/* GLASS BADGE - Refined color and "Fullness" */}
        <div className="absolute top-4 left-4 z-20">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 backdrop-blur-xl border border-white/20 rounded-full shadow-xl">
            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] font-black text-white uppercase tracking-widest">
              {category.itemCount} {category.itemCount === 1 ? 'ITEM' : 'ITEMS'}
            </span>
          </div>
        </div>

        {/* TEXT OVERLAY */}
        <div className="absolute bottom-6 left-6 right-6 z-20 transition-transform duration-500 group-hover:-translate-y-3">
          <h3 className="text-3xl font-black text-white uppercase italic tracking-tighter drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
            {category.name}
          </h3>
          <div className="max-h-0 opacity-0 group-hover:max-h-20 group-hover:opacity-100 transition-all duration-500 ease-in-out">
            <p className="text-xs text-zinc-200 mt-2 font-semibold leading-relaxed line-clamp-2 drop-shadow-md">
              {category.description || "Explore our premium selection."}
            </p>
          </div>
        </div>
      </div>

      {/* ACTION SECTION - 18% Height */}
      <div className="h-[18%] w-full bg-[#050505] flex items-center justify-between px-5 border-t border-white/10 z-30 relative">
        <div className="flex items-center gap-3">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(category);
            }}
            className="cursor-pointer flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white hover:bg-primary transition-all text-[10px] font-black uppercase tracking-[0.2em]"
          >
            <Edit2 size={12} strokeWidth={3} />
            Edit
          </button>
          
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(category);
            }}
            className="cursor-pointer flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white hover:bg-destructive transition-all text-[10px] font-black uppercase tracking-[0.2em]"
          >
            <Trash2 size={12} strokeWidth={3} />
            Delete
          </button>
        </div>
        
        <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-zinc-900 text-zinc-500 group-hover:bg-primary group-hover:text-white   cursor-pointer border border-white/5">
          <ChevronRight size={20} strokeWidth={3} />
        </div>
      </div>
    </Card>
  );
}