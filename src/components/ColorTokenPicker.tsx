import { useMemo, useState } from "react";
import type { Edge, Node } from "@xyflow/react";
import { Check, ChevronsUpDown } from "lucide-react";

import type { ComponentNodeData } from "@/types/component";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { listAssignableColorTokens, type AssignableColorToken } from "@/lib/variantColors";
import { getTokenPathFromEdges } from "@/lib/semanticTokens";
import { getTokenKindLabel, isSemanticToken } from "@/lib/tokenValues";

interface ColorTokenPickerProps {
	/** Token the role currently maps to. */
	value: string;
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
	onSelect: (tokenId: string) => void;
	/** Accessible name for the trigger, e.g. "Background color token". */
	ariaLabel: string;
	/** Offer literals only, for a slot that must name the token holding a value. */
	literalsOnly?: boolean;
	/** Render the current value quietly, e.g. while it is inherited from elsewhere. */
	muted?: boolean;
}

/** One selectable token in the list. */
interface ColorTokenOption extends AssignableColorToken {
	kindLabel: string;
}

/**
 * Picker for the color token a variant role maps to, or the literal a theme
 * maps an alias to.
 *
 * Roles point at tokens instead of copying a value, so this lists every token
 * that resolves to a color, semantic aliases included. Semantics sit in their
 * own group, first, because they are the layer a role should use. An id that no
 * longer resolves reads as missing rather than as an empty choice.
 */
export const ColorTokenPicker = ({ value, nodes, edges, onSelect, ariaLabel, literalsOnly = false, muted = false }: ColorTokenPickerProps) => {
	const [open, setOpen] = useState(false);

	const allOptions = useMemo<ColorTokenOption[]>(() => listAssignableColorTokens(nodes, edges).map((token) => ({ ...token, kindLabel: getTokenKindLabel(token.isSemantic ? "semantic" : "literal") })), [nodes, edges]);
	const nodeLookup = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

	const semantics = literalsOnly ? [] : allOptions.filter((option) => option.isSemantic);
	const literals = allOptions.filter((option) => !option.isSemantic);
	// The current value is shown even when it isn't offered, so a mapping that
	// names something else (a branch segment, a literal with no type) reads as
	// itself instead of as missing.
	const selected = allOptions.find((option) => option.id === value);
	const boundNode = selected || !value ? undefined : nodes.find((node) => node.id === value);
	const boundLabel = boundNode ? getTokenPathFromEdges(value, nodeLookup, edges) : undefined;
	const shownLabel = selected?.label ?? boundLabel;
	const shownIsSemantic = selected?.isSemantic ?? isSemanticToken(boundNode?.data.tokenKind);

	const emptyTrigger = literalsOnly ? "Select a literal" : "Select a color token";

	const renderOption = (option: ColorTokenOption) => (
		<CommandItem
			key={option.id}
			value={`${option.kindLabel} ${option.label} ${option.id}`}
			onSelect={() => {
				onSelect(option.id);
				setOpen(false);
			}}
		>
			<span className="mr-2 size-3.5 shrink-0 rounded-sm border border-border" style={{ backgroundColor: option.swatch ?? "transparent" }} aria-hidden="true" />
			{/* A semantic token is its alias, so it keeps the mono register, as on the canvas. */}
			<span className={`min-w-0 truncate${option.isSemantic ? " font-mono" : ""}`}>{option.label}</span>
			{option.id === value && <Check className="ml-auto size-4 shrink-0" />}
		</CommandItem>
	);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={ariaLabel} className="w-full justify-between font-normal">
					<span className="flex min-w-0 items-center gap-2">
						{selected && <span className="size-3.5 shrink-0 rounded-sm border border-border" style={{ backgroundColor: selected.swatch ?? "transparent" }} aria-hidden="true" />}
						<span className={`min-w-0 truncate${shownIsSemantic ? " font-mono" : ""}${shownLabel ? (muted ? " text-muted-foreground" : "") : value ? " text-destructive-ink" : " text-muted-foreground"}`}>{shownLabel ?? (value ? "Missing token" : emptyTrigger)}</span>
					</span>
					<ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
				</Button>
			</PopoverTrigger>
			<PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
				<Command>
					<CommandInput placeholder={literalsOnly ? "Search literals..." : "Search color tokens..."} />
					<CommandList>
						<CommandEmpty>{literalsOnly ? "No color literals yet. Add a literal token to the canvas first." : "No color tokens yet. Add a color token to the canvas first."}</CommandEmpty>
						{semantics.length > 0 && (
							<CommandGroup heading={<span className="flex items-baseline gap-1.5">Semantics<span className="font-normal">preferred</span></span>}>{semantics.map(renderOption)}</CommandGroup>
						)}
						{literals.length > 0 && <CommandGroup heading="Literals">{literals.map(renderOption)}</CommandGroup>}
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
};

