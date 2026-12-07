import type { AuditFinding, AuditFix } from "@/lib/tokenAudit";
import { Button } from "@/components/ui/button";
import { FindingList } from "@/components/FindingList";

interface TokenHealthProps {
	findings: AuditFinding[];
	/** Select the node a finding points at, so the canvas and map can show it. */
	onSelectNode?: (nodeId: string) => void;
	/** Apply a finding's fix. Findings without a fix render no button. */
	onApplyFix?: (fix: AuditFix) => void;
}

/**
 * Read-only review of the deterministic token audit, shown as a view of its own.
 * Findings are grouped by severity and selecting one points the canvas and map at
 * the affected node.
 */
export const TokenHealth = ({ findings, onSelectNode, onApplyFix }: TokenHealthProps) => (
	<section className="flex h-full min-h-0 flex-col bg-canvas" aria-labelledby="review-heading">
		<div className="flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border px-6 py-4">
			<h1 id="review-heading" className="font-display text-lg font-semibold text-foreground">System health</h1>
			<p className="text-sm text-muted-foreground" role="status">{findings.length === 0 ? "No findings" : `${findings.length} ${findings.length === 1 ? "finding" : "findings"}`}</p>
		</div>

		{findings.length === 0 ? (
			<div className="flex flex-1 items-center justify-center p-6 text-center">
				<div>
					<p className="text-sm font-medium text-foreground">System health is clean</p>
					<p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">No invalid values, dangling theme values, unused tokens, values on branch segments, or color roles bound to literals.</p>
				</div>
			</div>
		) : (
			<div className="min-h-0 flex-1 overflow-y-auto">
				<FindingList
					className="bg-canvas px-3 pt-3 pb-28"
					findings={findings}
					onSelect={
						onSelectNode
							? (finding) => {
									const nodeId = finding.nodeIds[0];
									if (nodeId) onSelectNode(nodeId);
								}
							: undefined
					}
					renderAction={(finding) => {
						const fix = finding.fix;
						if (!fix || !onApplyFix) return null;
						return (
							<Button variant="outline" size="sm" className="h-auto whitespace-normal py-1 text-left hover:bg-primary hover:text-primary-foreground" onClick={() => onApplyFix(fix)}>
								{fix.summary}
							</Button>
						);
					}}
				/>
			</div>
		)}
	</section>
);
