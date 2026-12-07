import { useEffect, useId, useRef, useState } from "react";

export function CopyField({ label, value }: { label: string; value: string }) {
	const id = useId();
	const input = useRef<HTMLInputElement>(null);
	const [status, setStatus] = useState<"idle" | "copied" | "blocked">("idle");

	useEffect(() => {
		if (status !== "copied") {
			return;
		}
		const timer = window.setTimeout(() => setStatus("idle"), 2000);
		return () => window.clearTimeout(timer);
	}, [status]);

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			setStatus("copied");
		} catch {
			input.current?.select();
			setStatus("blocked");
		}
	}

	return (
		<div className="copy-field">
			<label htmlFor={id}>{label}</label>
			<div className="copy-row">
				<input
					className="copy-input"
					id={id}
					ref={input}
					readOnly
					value={value}
					onFocus={(event) => event.target.select()}
				/>
				<button type="button" className="secondary" onClick={copy}>
					{status === "copied" ? "Copied" : "Copy link"}
				</button>
			</div>
			<p className="copy-status" aria-live="polite">
				{status === "copied"
					? "Link copied."
					: status === "blocked"
						? "Couldn't copy. Select the link and copy it."
						: ""}
			</p>
		</div>
	);
}
