import { useState } from "react";
import { Check, HelpCircle, Keyboard, LayoutGrid, Moon, Monitor, Palette, Save, Sun, UserRound, X } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { commandSymbol, historyChordKeys } from "@/lib/platform";
import { useTheme, type Theme } from "@/hooks/useTheme";
import { AccountSettingsSection } from "@/components/AccountSettingsSection";
import type { AccountSettingsProps } from "@/lib/account";

type SettingsSection = "shortcuts" | "layout" | "auto-save" | "tutorial" | "color-theme" | "account";

interface SettingsDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Layout options */
	autoSmartLayout: boolean;
	onToggleAutoSmartLayout: () => void;
	paletteNodesVisible: boolean;
	onTogglePaletteNodes: () => void;
	/** Auto-save */
	autoSaveEnabled: boolean;
	onToggleAutoSave: () => void;
	autoSaveAvailable: boolean;
	onSaveNow: () => void;
	/** Tutorial */
	onReplayTutorial: () => void;
	/** Account: name, email, password, and deletion. */
	account: AccountSettingsProps;
}

const SECTIONS: { id: SettingsSection; label: string; description: string; icon: typeof Keyboard }[] = [
	{ id: "shortcuts", label: "Keyboard shortcuts", description: "Every chord the canvas listens for.", icon: Keyboard },
	{ id: "layout", label: "Layout options", description: "How the canvas arranges and frames the plan.", icon: LayoutGrid },
	{ id: "auto-save", label: "Auto-save", description: "When changes are written to the project.", icon: Save },
	{ id: "tutorial", label: "Tutorial", description: "Take the onboarding tour again.", icon: HelpCircle },
	{ id: "color-theme", label: "Color theme", description: "How the app looks.", icon: Palette },
	{ id: "account", label: "Account", description: "Your name, sign-in details, and account access.", icon: UserRound },
];

const THEME_OPTIONS: { value: Theme; label: string; hint: string; icon: typeof Sun }[] = [
	{ value: "light", label: "Light", hint: "Always light", icon: Sun },
	{ value: "dark", label: "Dark", hint: "Always dark", icon: Moon },
	{ value: "system", label: "System", hint: "Follow the OS setting", icon: Monitor },
];

/**
 * The chord list, resolved for the current platform. `⌘` is used on macOS;
 * elsewhere the command modifier prints as `Ctrl` and the history chord gains
 * a shift so it doesn't collide with the browser's history panel.
 */
const buildShortcuts = (): { keys: string[]; action: string; description?: string }[] => {
	const cmd = commandSymbol();
	const historyKeys = historyChordKeys();
	return [
		{ keys: [cmd, "N"], action: "Add a node" },
		{ keys: [cmd, "S"], action: "Save a new version" },
		{ keys: [cmd, "O"], action: "Optimize layout" },
		{ keys: [cmd, "0"], action: "Fit view", description: "Scale the canvas to fit all nodes" },
		{ keys: [cmd, "Z"], action: "Undo" },
		{ keys: ["⇧", cmd, "R"], action: `Redo (⇧${cmd}Z also works)` },
		{ keys: historyKeys, action: "Version history" },
		{ keys: [cmd, "\\"], action: "Hide / show the UI" },
		{ keys: [cmd, "K"], action: "Design-system advisor" },
	];
};

const Kbd = ({ children }: { children: React.ReactNode }) => (
	<kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-border bg-muted px-1.5 font-display text-xs text-foreground">
		{children}
	</kbd>
);

const SettingRow = ({ title, description, control }: { title: string; description: string; control: React.ReactNode }) => (
	<div className="flex items-center justify-between gap-6 py-4 text-balance">
		<div className="min-w-0">
			<p className="text-sm font-medium text-foreground">{title}</p>
			<p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
		</div>
		<div className="shrink-0">{control}</div>
	</div>
);

/**
 * Nav + section content, kept portal-free so it can be server-rendered and
 * tested on its own. `SettingsDialog` wraps this in the full-screen portal.
 */
export const SettingsBody = ({
	onClose,
	autoSmartLayout,
	onToggleAutoSmartLayout,
	paletteNodesVisible,
	onTogglePaletteNodes,
	autoSaveEnabled,
	onToggleAutoSave,
	autoSaveAvailable,
	onSaveNow,
	onReplayTutorial,
	account,
}: Omit<SettingsDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) => {
	const { theme, setTheme } = useTheme();
	const [active, setActive] = useState<SettingsSection>("shortcuts");
	const activeSection = SECTIONS.find((section) => section.id === active) ?? SECTIONS[0];

	const handleReplayTutorial = () => {
		onClose();
		onReplayTutorial();
	};

	return (
		<div className="flex min-h-0 flex-1">
			{/* Section nav */}
			<nav aria-label="Settings sections" className="flex w-56 shrink-0 flex-col gap-1 overflow-y-auto border-r border-border p-3">
				{SECTIONS.map(({ id, label, icon: Icon }) => (
					<button
						key={id}
						type="button"
						onClick={() => setActive(id)}
						aria-current={active === id ? "true" : undefined}
						className={cn(
							"flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
							active === id ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
						)}
					>
						<Icon className="size-4 shrink-0" />
						{label}
					</button>
				))}
			</nav>

			{/* Section content */}
			<ScrollArea className="min-w-0 flex-1">
				<div className="mx-auto w-full max-w-2xl px-6 py-6 sm:px-10">
					<h2 className="font-display text-base font-semibold text-foreground">{activeSection.label}</h2>
					<p className="mt-1 text-sm text-muted-foreground">{activeSection.description}</p>

					<Separator className="my-5" />

					{active === "shortcuts" && (
						<ul className="flex flex-col divide-y divide-border">
							{buildShortcuts().map(({ keys, action, description }) => (
								<li key={action} className="flex items-center justify-between gap-6 py-3">
									<span className="text-sm text-foreground">
										{action}
										{description ? <span className="block text-xs font-normal text-muted-foreground">{description}</span> : null}
									</span>
									<span className="flex shrink-0 items-center gap-1">
										{keys.map((key, index) => (
											<span key={index} className="flex items-center gap-1">
												{index > 0 && <span className="text-xs text-muted-foreground">+</span>}
												<Kbd>{key}</Kbd>
											</span>
										))}
									</span>
								</li>
							))}
						</ul>
					)}

					{active === "layout" && (
						<div className="divide-y divide-border">
							<SettingRow
								title="Auto-optimize layout"
								description="Keep the layout tidy as you build."
								control={<Switch checked={autoSmartLayout} onCheckedChange={onToggleAutoSmartLayout} aria-label="Auto-optimize layout" />}
							/>
							<SettingRow
								title="Include color palette on the canvas"
								description="Draw the palette swatches on the canvas instead of leaving them to the palette view. Leaving this off can improve performance by reducing the number of nodes rendered on the canvas."
								control={<Switch checked={paletteNodesVisible} onCheckedChange={onTogglePaletteNodes} aria-label="Include color palette on the canvas" />}
							/>
						</div>
					)}

					{active === "auto-save" && (
						<div className="divide-y divide-border">
							<SettingRow
								title="Auto-save"
								description={autoSaveAvailable ? "Save changes automatically." : "Sign in and open a project to enable auto-save."}
								control={
									<Switch
										checked={autoSaveEnabled}
										onCheckedChange={onToggleAutoSave}
										disabled={!autoSaveAvailable}
										aria-label="Auto-save"
									/>
								}
							/>
							<div className="flex items-center justify-between gap-6 py-4">
								<div className="min-w-0">
									<p className="text-sm font-medium text-foreground">Save now</p>
									<p className="mt-0.5 text-xs text-muted-foreground">Write a new version of the current plan immediately.</p>
								</div>
								<Button variant="outline" size="sm" onClick={onSaveNow} disabled={!autoSaveAvailable}>
									Save now
								</Button>
							</div>
						</div>
					)}

					{active === "tutorial" && (
						<div className="flex flex-col items-start gap-4">
							<p className="text-sm text-muted-foreground">
								The tour walks through the canvas, the map, and the project tools. It runs once when a file first opens — replay it whenever you want a refresher.
							</p>
							<Button variant="outline" size="sm" onClick={handleReplayTutorial}>
								Replay the tutorial
							</Button>
						</div>
					)}

					{active === "color-theme" && (
						<ul className="flex flex-col gap-2">
							{THEME_OPTIONS.map(({ value, label, hint, icon: Icon }) => {
								const selected = theme === value;
								return (
									<li key={value}>
										<button
											type="button"
											onClick={() => setTheme(value)}
											aria-pressed={selected}
											className={cn(
												"flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
												selected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/60",
											)}
										>
											<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-foreground">
												<Icon className="size-3.5" />
											</span>
											<span className="min-w-0 flex-1">
												<span className="block text-sm font-medium text-foreground">{label}</span>
												<span className="block text-xs text-muted-foreground">{hint}</span>
											</span>
												{selected && <Check className="size-4 shrink-0 text-primary" />}
											</button>
										</li>
									);
									})}
								</ul>
							)}

							{active === "account" && <AccountSettingsSection {...account} />}
						</div>
					</ScrollArea>
		</div>
	);
};

/**
 * Full-screen app settings. A scaffold: one nav per concern, with the
 * scaffold-level wiring already in place so the shape of each section is
 * visible before the individual settings grow their own depth.
 */
export const SettingsDialog = ({ open, onOpenChange, ...bodyProps }: SettingsDialogProps) => (
	<Dialog open={open} onOpenChange={onOpenChange}>
		<DialogContent variant="fullscreen" showCloseButton={false}>
			<DialogHeader className="flex shrink-0 flex-row items-center gap-3 border-b border-border px-4 py-3 sm:px-6">
				<div className="min-w-0 flex-1">
					<DialogTitle className="text-sm font-medium">Settings</DialogTitle>
					<DialogDescription className="truncate text-xs">App-wide preferences for the canvas, map, and project.</DialogDescription>
				</div>
				<Button variant="ghost" size="icon-sm" aria-label="Close settings" onClick={() => onOpenChange(false)}>
					<X className="size-4" />
				</Button>
			</DialogHeader>
			<SettingsBody {...bodyProps} onClose={() => onOpenChange(false)} />
		</DialogContent>
	</Dialog>
);
