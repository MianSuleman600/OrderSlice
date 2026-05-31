// src/components/Loader.tsx
import React from "react";
import { LoadingState } from "@/components/ui/loading";

interface LoaderProps {
  text?: string;
}

export const Loader: React.FC<LoaderProps> = ({ text = "Loading..." }) => {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/30 z-50">
      <div className="rounded-xl bg-card p-6 shadow-lg">
        <LoadingState label={text} size="lg" className="min-w-48" />
      </div>
    </div>
  );
};
