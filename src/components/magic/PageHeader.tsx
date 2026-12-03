import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
      <div className="min-w-0">
        <h1 className="text-magic truncate text-2xl font-bold">{title}</h1>
        {subtitle && (
          <p className="font-serif text-base italic text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {action}
    </header>
  );
}
