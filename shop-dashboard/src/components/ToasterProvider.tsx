// src/components/ToasterProvider.tsx
"use client";

import { Toaster } from "react-hot-toast";
import React from "react";

export const ToastProvider: React.FC = () => {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          borderRadius: "0.5rem",
          background: "var(--bg-card)",
          color: "var(--text-main)",
          fontFamily: "var(--font-ui-en)",
        },
        success: {
          iconTheme: {
            primary: "var(--success)",
            secondary: "var(--bg-card)",
          },
        },
        error: {
          iconTheme: {
            primary: "var(--danger)",
            secondary: "var(--bg-card)",
          },
        },
      }}
    />
  );
};
