import { useMemo, useState } from "react";
import type { Edge, Node } from "@xyflow/react";
import { Check, ChevronsUpDown } from "lucide-react";

import type { ComponentNodeData } from "@/types/component";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { listAssignableColorTokens, type AssignableColorToken } from "@/lib/variantColors";
import { getTokenKindLabel } from "@/lib/tokenValues";

interface ColorTokenPickerProps {
	/** Token the role currently maps to. */
	value: string;
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
	onSelect: (tokenId: string) => void;
	/** Accessible name for the trigger, e.g. "Background color token". */
	ariaLabel: string;
}

/** One selectable token in the list. */
interface ColorTokenOption extends AssignableColorToken {
	kindLabel: string;
}

/**
 * Picker for the color token a variant role maps to.
 *
 * Roles point at tokens instead of copying a value, so this lists every token
 * that resolves to a color, aliases included. Aliases sit in their own group,
 * first, because they are the layer a role should use. An id that no longer
 * resolves reads as missing rather than as an empty choice.
 */
export const ColorTokenPicker = ({ value, nodes, edges, onSelect, ariaLabel }: ColorTokenPickerProps) => {
	const [open, setOpen] = useState(false);

	const options = useMemo<ColorTokenOption[]>(() => listAssignableColorTokens(nodes, edges).map((token) => ({ ...token, kindLabel: getTokenKindLabel(token.isAlias ? "alias" : "literal") })), [nodes, edges]);

	const selected = options.find((option) => option.id === value);
	const aliases = options.filter((option) => option.isAlias);
	const literals = options.filter((option) => !option.isAlias);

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
			{/* An alias is its name, so it keeps the mono register, as on the canvas. */}
			<span className={`min-w-0 truncate${option.isAlias ? " font-mono" : ""}`}>{option.label}</span>
			{option.id === value && <Check className="ml-auto size-4 shrink-0" />}
		</CommandItem>
	);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={ariaLabel} className="w-full justify-between font-normal">
					<span className="flex min-w-0 items-center gap-2">
						{selected && <span className="size-3.5 shrink-0 rounded-sm border border-border" style={{ backgroundColor: selected.swatch ?? "transparent" }} aria-hidden="true" />}
						<span className={`min-w-0 truncate${selected?.isAlias ? " font-mono" : ""}${selected ? "" : value ? " text-destructive" : " text-muted-foreground"}`}>{selected ? selected.label : value ? "Missing token" : "Select a color token"}</span>
					</span>
					<ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
				</Button>
			</PopoverTrigger>
			<PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
				<Command>
					<CommandInput placeholder="Search color tokens..." />
					<CommandList>
						<CommandEmpty>No color tokens yet. Add a color token to the canvas first.</CommandEmpty>
						{aliases.length > 0 && <CommandGroup heading={<span className="flex items-baseline gap-1.5">Aliases<span className="font-normal">preferred</span></span>}>{aliases.map(renderOption)}</CommandGroup>}
						{literals.length > 0 && <CommandGroup heading="Literals">{literals.map(renderOption)}</CommandGroup>}
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
};

