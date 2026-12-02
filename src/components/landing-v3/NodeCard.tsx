import { COMPONENT_TYPE_META, getComponentIcon, getNodeTypeLabel } from '@/lib/componentTypes';
import type { ComponentType } from '@/types/component';

/* A derivative of the app's ComponentNode for the marketing diagrams: same
   structure and styling (2px type border, workspace fill, top colour bar, type
   label + the real type icon, breadcrumb title, description, colour swatch,
   handles) using the app's own CSS variables. Optional `colors` renders the
   variant's colour-role → token → swatch rows, as the real card does. */

export interface ColorRole {
  role: string;
  tokenPath: string;
  light: string;
  dark: string;
}

interface NodeCardProps {
  type: ComponentType;
  title: string;
  prefix?: string;
  desc?: string;
  mono?: boolean;
  swatch?: string;
  compact?: boolean;
  colors?: ColorRole[];
  className?: string;
}

export function NodeCard({ type, title, prefix, desc, mono, swatch, compact, colors, className }: NodeCardProps) {
  const meta = COMPONENT_TYPE_META[type] ?? COMPONENT_TYPE_META['main-component'];
  const Icon = getComponentIcon(type);
  const fill = `hsl(var(${meta.colorVar}))`;
  const ink = `hsl(var(${meta.colorVar}-ink))`;

  if (compact) {
    return (
      <div className="relative flex w-full flex-col overflow-hidden rounded-md border-2 shadow-sm" style={{ borderColor: fill, background: 'hsl(var(--workspace))' }}>
        <div className="h-1 w-full" style={{ background: fill }} />
        <div className="flex items-center gap-1.5 px-2 py-1.5">
          <span className="truncate text-[11px] font-medium leading-none" style={{ color: 'hsl(var(--foreground))', fontFamily: mono ? 'var(--unt-mono)' : undefined }}>{title}</span>
          {swatch && <span className="ml-auto size-3 shrink-0 rounded-sm border" style={{ background: swatch, borderColor: 'hsl(var(--border))' }} aria-hidden="true" />}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex w-full flex-col rounded-lg border-2 shadow-md ${className ?? ''}`}
      style={{ borderColor: fill, background: 'hsl(var(--workspace))' }}
    >
      <div className="h-0.5 w-full rounded-t-md" style={{ background: fill }} />
      <div className="relative flex-1 px-3 py-2 pb-3">
        <div className="mb-2 flex flex-col gap-2">
          <div className="flex flex-row items-center justify-between gap-2">
            <p className="text-[12px] capitalize" style={{ color: ink }}>{getNodeTypeLabel(type)}</p>
            <div className="flex items-center gap-1 rounded-md p-1" style={{ color: ink }}>
              <Icon className="size-3" />
            </div>
          </div>
          <h3 className={`break-words text-sm font-medium leading-tight${mono ? ' font-mono' : ''}`} style={{ color: 'hsl(var(--foreground))' }}>
            {prefix && <span style={{ color: 'hsl(var(--muted-foreground))' }}>{prefix}</span>}
            {title}
          </h3>
        </div>
        {desc && <p className="break-words text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{desc}</p>}

        {colors && colors.length > 0 && (
          <div className="mt-2 border-t pt-1" style={{ borderColor: 'hsl(var(--muted-foreground) / 0.15)' }}>
            <div className="mb-1 flex items-center justify-between text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <span>Colors</span><span>Light · Dark</span>
            </div>
            {colors.map((c) => (
              <div key={c.role} className="flex items-center gap-1.5 py-[1px]">
                <span className="size-1.5 shrink-0 rounded-full" style={{ background: c.light }} />
                <span className="w-[64px] shrink-0 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{c.role}</span>
                <span className="truncate font-mono text-[9px]" style={{ color: 'hsl(var(--foreground))' }}>{c.tokenPath}</span>
                <span className="ml-auto flex shrink-0 gap-0.5">
                  <span className="size-2.5 rounded-sm border" style={{ background: c.light, borderColor: 'hsl(var(--border))' }} />
                  <span className="size-2.5 rounded-sm border" style={{ background: c.dark, borderColor: 'hsl(var(--border))' }} />
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      {swatch && (
        <span className="absolute bottom-3 right-3 size-3.5 rounded-sm border" style={{ background: swatch, borderColor: 'hsl(var(--border))' }} aria-hidden="true" />
      )}
      <span className="absolute left-1/2 -top-1 size-2.5 -translate-x-1/2 rounded-full border-2" style={{ background: 'hsl(var(--workspace))', borderColor: fill }} aria-hidden="true" />
      <span className="absolute left-1/2 -bottom-1 size-2.5 -translate-x-1/2 rounded-full border-2" style={{ background: 'hsl(var(--workspace))', borderColor: fill }} aria-hidden="true" />
    </div>
  );
}
