export function PaidCheck() {
	return (
		<span className="paid-check" aria-hidden="true">
			<CheckSvg />
		</span>
	);
}

export function StatusLine({
	kind,
	children,
	extra,
	className,
}: {
	kind: "paid" | "paying" | "paused" | "ended";
	children: string;
	extra?: string;
	className?: string;
}) {
	return (
		<p
			className={className ? `pay-status ${className}` : "pay-status"}
			data-kind={kind}
			role="status"
		>
			<span className="status-icon" aria-hidden="true">
				{kind === "paid" ? <CheckSvg /> : null}
			</span>
			<span>{children}</span>
			{extra ? <span className="amount-read">{extra}</span> : null}
		</p>
	);
}

function CheckSvg() {
	return (
		<svg viewBox="0 0 12 12" aria-hidden="true">
			<path
				d="M2.5 6.3l2.3 2.3 4.7-5"
				fill="none"
				stroke="currentColor"
				strokeWidth="1.8"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}
