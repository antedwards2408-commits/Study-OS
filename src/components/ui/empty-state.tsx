import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start border-t border-border py-8">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <h3 className="text-title-3 text-foreground">{title}</h3>
      {description && (
        <p className="text-body text-muted mt-1 max-w-prose">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
