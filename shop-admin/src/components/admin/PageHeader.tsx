import { ReactNode } from 'react';

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
};

export default function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="space-y-2">
        {eyebrow ? (
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-primary">{eyebrow}</p>
        ) : null}
        <h1 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">{title}</h1>
        <p className="max-w-2xl text-sm font-medium leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {actions ? <div className="flex flex-col gap-3 sm:flex-row sm:items-center">{actions}</div> : null}
    </header>
  );
}
