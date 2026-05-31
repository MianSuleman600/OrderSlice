import { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh w-full" data-header-theme="dark">
      <main className="min-h-dvh w-full">{children}</main>
    </div>
  );
}
