import { getComponentIcon, getNodeTypeLabel } from '@/lib/componentTypes';
import { DEFAULT_COLOR_THEMES } from '@/lib/colorThemes';
import type { ComponentType } from '@/types/component';

/* A pillar-sized copy of the app's ComponentNode card.

   The real card is a canvas node: its handle tints come from React Flow's store,
   its Colors rows resolve from the live document, and it carries selection and
   resize controls — none of which belong in a marketing drawing, and none of
   which change how it looks. So the pillars draw the card's anatomy instead,
   from the product's own sources: the type's accent bar, label and icon
   (componentTypes), the node name, and for a variant the Colors legend and its
   role → token rows. That keeps the drawing honest to the product and lets it
   follow the app rather than drift beside it. */

export interface MiniRow {
  role: string;
  /** The alias the role resolves to, e.g. `brand.primary.foreground`. */
  token: string;
  /** One swatch per theme, in the legend's order. */
  swatches: readonly string[];
}

export function MiniNode({
  type,
  label,
  rows,
}: {
  type: ComponentType;
  label: string;
  rows?: readonly MiniRow[];
}) {
  const Icon = getComponentIcon(type);
  // The canvas labels a semantic token "Token Semantic"; at pillar scale the type
  // word alone says the same thing without setting the card's width.
  const kind = getNodeTypeLabel(type, type === 'token' ? 'semantic' : undefined).split(' ')[0];

  return (
    <div className={`unt-mini unt-mini-${type}`}>
      <i className="unt-mini-bar" aria-hidden="true" />
      <div className="unt-mini-body">
        <div className="unt-mini-type">
          <span>{kind}</span>
          <Icon className="unt-mini-icon" aria-hidden="true" />
        </div>
        <p className={`unt-mini-title${type === 'token' ? ' is-mono' : ''}`}>{label}</p>

        {rows && rows.length > 0 && (
          <div className="unt-mini-colors">
            <div className="unt-mini-legend">
              <span>Colors</span>
              <span>{DEFAULT_COLOR_THEMES.map((theme) => theme.label).join(' · ')}</span>
            </div>
            {rows.map((row) => (
              <div className="unt-mini-row" key={row.role}>
                <span className="unt-mini-swatches" aria-hidden="true">
                  {row.swatches.map((swatch, i) => (
                    <i key={`${row.role}-${i}`} style={{ backgroundColor: swatch }} />
                  ))}
                </span>
                <span className="unt-mini-role">{row.role}</span>
                <span className="unt-mini-path">{row.token}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
