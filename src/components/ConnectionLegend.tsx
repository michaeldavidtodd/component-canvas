import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { COMPONENT_TYPES } from "@/lib/componentTypes";

export const ConnectionLegend = () => {
	return (
		<Card className="max-lg:hidden w-50 p-0">
			<Collapsible defaultOpen className="flex flex-col">
				<CollapsibleTrigger className="flex w-full items-center gap-2 px-4 py-3 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
					<span className="text-xs font-medium text-foreground">Node Types</span>
					<ChevronDown className="ms-auto size-3.5 shrink-0 text-muted-foreground transition-transform data-[state=open]:rotate-180" />
				</CollapsibleTrigger>
				<CollapsibleContent className="flex flex-col gap-4 px-4 pb-4">
					<section className="space-y-2">
						{COMPONENT_TYPES.map(({ type, label, icon: Icon, bgClass }) => (
							<div key={type} className="flex items-center gap-2">
								<div className={`p-1 rounded-md text-background ${bgClass}`}>
									<Icon className="w-3 h-3" />
								</div>
								<span className="text-xs text-muted-foreground">{label}</span>
							</div>
						))}
					</section>
					{/*<section className="space-y-2">
						<h4 className="text-xs font-medium text-foreground">Connection Types</h4>
						{CONNECTION_TYPE_LIST.map(({ id, label, swatchClass }) => (
							<div key={id} className="flex items-center gap-2">
								<div className={`w-3 shrink-0 h-0.5 rounded-md ${swatchClass}`} />
								<span className="text-xs text-muted-foreground">{label}</span>
							</div>
						))}
					</section>*/}
				</CollapsibleContent>
			</Collapsible>
		</Card>
	);
};
