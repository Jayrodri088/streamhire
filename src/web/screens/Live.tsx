import { useEffect, useRef, useState } from "react";
import { formatCkb } from "../../shared/money.ts";
import type { SessionSnapshot } from "../../shared/types.ts";
import { ApiError, command, messageFor } from "../api.ts";
import { PaidCheck, StatusLine } from "../components/PayMarks.tsx";
import { RollingAmount } from "../components/RollingAmount.tsx";

export function Live({
	snapshot,
	token,
}: {
	snapshot: SessionSnapshot;
	token: string;
}) {
	const paid = ckb(snapshot.settledShannons);
	const rate = ckb(snapshot.rateShannons);
	const client = snapshot.role === "client";
	const other = client ? snapshot.freelancerName : snapshot.clientName;
	const [busy, setBusy] = useState<"pause" | "stop" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [freshMinute, setFreshMinute] = useState<number | null>(null);
	const [spoken, setSpoken] = useState("");
	const seenMinutes = useRef(snapshot.settledMinutes);
	const ended = snapshot.state === "ended";
	const paused = snapshot.state === "paused";
	const elapsed = useElapsed(snapshot.activeMs, snapshot.state === "live");
	const left = Math.max(0, snapshot.capMinutes - snapshot.settledMinutes);
	const used = snapshot.capMinutes
		? Math.min(100, (snapshot.settledMinutes / snapshot.capMinutes) * 100)
		: 0;
	const kind = statusKind(snapshot);

	useEffect(() => {
		if (snapshot.settledMinutes > seenMinutes.current) {
			setFreshMinute(snapshot.settledMinutes);
			setSpoken(`${paid} ${client ? "paid" : "earned"} so far.`);
		}
		seenMinutes.current = snapshot.settledMinutes;
	}, [snapshot.settledMinutes, paid, client]);

	async function run(action: "pause" | "resume" | "stop") {
		setBusy(action === "resume" ? "pause" : action);
		setError(null);
		try {
			await command(snapshot.id, token, action);
		} catch (caught) {
			setError(
				messageFor(caught instanceof ApiError ? caught.code : "unknown"),
			);
		} finally {
			setBusy(null);
		}
	}

	const rows = [...snapshot.minutes].reverse();

	return (
		<main className="live">
			<section className="live-main">
				<header className="live-who">
					<span className="avatar" aria-hidden="true">
						{initials(other)}
					</span>
					<div>
						<h1>Call with {other}</h1>
						<p className="live-meta">
							{rate} per minute · limit {snapshot.capMinutes} minutes
						</p>
					</div>
				</header>
				<div className="sample-top">
					<span className="sample-pill">
						<span
							className={ended || paused ? "dot" : "dot present"}
							aria-hidden="true"
						/>
						{ended ? "Ended" : paused ? "Paused" : "Live"}
					</span>
					<span className="sample-clock">{clockLabel(elapsed)}</span>
				</div>
				<p className="kicker">{client ? "Paid so far" : "Earned so far"}</p>
				<RollingAmount
					className="live-amount"
					value={formatCkb(BigInt(snapshot.settledShannons))}
				/>
				<StatusLine kind={kind} extra={spoken} className="live-status">
					{caption(snapshot, client)}
				</StatusLine>
				<div className="usage">
					<div className="usage-line">
						<span>
							{snapshot.settledMinutes} of {snapshot.capMinutes} minutes paid
						</span>
						<span className="usage-left">{left} left</span>
					</div>
					<div className="usage-bar" aria-hidden="true">
						<span style={{ width: `${used}%` }} />
					</div>
				</div>
				{error ? (
					<p className="form-error" role="alert">
						{error}
					</p>
				) : null}
				{snapshot.lastError && !ended ? (
					<p className="form-error" role="alert">
						{snapshot.lastError.message}
					</p>
				) : null}
				<div className={ended ? "live-actions is-ended" : "live-actions"}>
					<p className="reassure">
						{ended
							? caption(snapshot, client)
							: client
								? `You've paid ${paid}. Nothing more is sent after you stop.`
								: `You've been paid ${paid}.`}
					</p>
					<div className="action-row">
						{ended ? (
							client ? (
								<a className="primary primary-inline" href="/">
									Set up another call
								</a>
							) : null
						) : (
							<>
								<button
									type="button"
									className={paused ? "primary primary-inline" : "secondary"}
									disabled={busy !== null}
									onClick={() => run(paused ? "resume" : "pause")}
								>
									{paused ? <PlayGlyph /> : <PauseGlyph />}
									{busy === "pause"
										? paused
											? "Resuming…"
											: "Pausing…"
										: paused
											? "Resume paid call"
											: "Pause"}
								</button>
								<button
									type="button"
									className={paused ? "secondary" : "primary primary-inline"}
									disabled={busy !== null}
									aria-busy={busy === "stop"}
									onClick={() => run("stop")}
								>
									<StopGlyph />
									{busy === "stop" ? "Stopping session…" : "Stop session"}
								</button>
							</>
						)}
					</div>
				</div>
			</section>
			<aside className="receipt" aria-label="Receipt">
				<header>
					<h2>Receipt</h2>
					<span>
						{snapshot.settledMinutes === 1
							? "1 minute paid"
							: `${snapshot.settledMinutes} minutes paid`}
					</span>
				</header>
				{rows.length === 0 ? (
					<p className="receipt-empty">
						No minutes paid yet. Minute 1 is paid when the call starts.
					</p>
				) : (
					<ol className="receipt-list">
						{rows.map((row) => (
							<li
								className={
									row.minute === freshMinute
										? "receipt-row row-new"
										: "receipt-row"
								}
								key={row.minute}
							>
								<div className="receipt-main">
									<p className="receipt-title">
										<PaidCheck />
										Minute {row.minute} paid
									</p>
									<p className="receipt-meta">
										{timeOf(row.settledAt)} · ID{" "}
										<span className="pid">{shortHash(row.paymentHash)}</span>
									</p>
								</div>
								<span className="receipt-amt">{ckb(row.amountShannons)}</span>
							</li>
						))}
					</ol>
				)}
				<div className="receipt-total">
					<span>{client ? "Total paid" : "Total earned"}</span>
					<span>{paid}</span>
				</div>
			</aside>
		</main>
	);
}

function statusKind(
	snapshot: SessionSnapshot,
): "paid" | "paying" | "paused" | "ended" {
	if (snapshot.state === "ended") {
		return "ended";
	}
	if (snapshot.settling) {
		return "paying";
	}
	if (snapshot.state === "paused") {
		return "paused";
	}
	return snapshot.settledMinutes > 0 ? "paid" : "paying";
}

function useElapsed(activeMs: number, running: boolean): number {
	const [tracked, setTracked] = useState(activeMs);
	const [extra, setExtra] = useState(0);
	if (tracked !== activeMs) {
		setTracked(activeMs);
		setExtra(0);
	}
	useEffect(() => {
		if (!running) {
			return;
		}
		const timer = window.setInterval(() => {
			setExtra((current) => current + 1000);
		}, 1000);
		return () => window.clearInterval(timer);
	}, [running]);
	return activeMs + extra;
}

function initials(name: string): string {
	const letters = name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((word) => word[0]?.toUpperCase() ?? "");
	return letters.join("") || "?";
}

function clockLabel(ms: number): string {
	const total = Math.max(0, Math.floor(ms / 1000));
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const seconds = total % 60;
	const body = `${pad(minutes)}:${pad(seconds)}`;
	return hours > 0 ? `${hours}:${body}` : body;
}

function timeOf(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) {
		return iso.slice(11, 19);
	}
	return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}

function caption(snapshot: SessionSnapshot, client: boolean): string {
	const paid = ckb(snapshot.settledShannons);
	const minutes =
		snapshot.settledMinutes === 1
			? "1 minute"
			: `${snapshot.settledMinutes} minutes`;
	if (snapshot.state === "ended") {
		if (snapshot.endReason === "cap_reached") {
			return client
				? `You reached your ${snapshot.capMinutes} minute limit`
				: `The ${snapshot.capMinutes} minute limit was reached. You were paid ${paid}.`;
		}
		return `${client ? "You paid" : "You were paid"} ${paid} for ${minutes}. Nothing more will be sent.`;
	}
	if (snapshot.settling) {
		return `Paying for minute ${snapshot.settling.minute}…`;
	}
	if (snapshot.state === "paused") {
		if (snapshot.pauseReason === "freelancer_idle") {
			return client
				? `Paused. ${snapshot.freelancerName} looks inactive. The clock resumes when they are back.`
				: "Paused. You look inactive. The clock resumes when you are back.";
		}
		return snapshot.settledMinutes > 0
			? `Paused. Minute ${snapshot.settledMinutes} is paid. Nothing more is sent while paused.`
			: "Paused. Nothing is sent while paused.";
	}
	if (snapshot.settledMinutes === 0) {
		return "The first minute is paid as the call starts.";
	}
	return `Minute ${snapshot.settledMinutes} paid`;
}

function ckb(shannons: string): string {
	return `${formatCkb(BigInt(shannons))}\u00a0CKB`;
}

function shortHash(hash: string): string {
	const hex = hash.startsWith("0x") ? hash.slice(2) : hash;
	if (hex.length < 8) {
		return hex;
	}
	return `${hex.slice(0, 4)}…${hex.slice(-4)}`;
}

function PauseGlyph() {
	return <span className="pause-glyph" aria-hidden="true" />;
}

function PlayGlyph() {
	return <span className="play-glyph" aria-hidden="true" />;
}

function StopGlyph() {
	return <span className="stop-glyph" aria-hidden="true" />;
}
