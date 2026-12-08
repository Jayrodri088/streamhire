import { useId, useState } from "react";
import { formatCkb } from "../../shared/money.ts";
import type { SessionSnapshot } from "../../shared/types.ts";
import { ApiError, command, messageFor } from "../api.ts";
import { CopyField } from "../components/CopyField.tsx";

export function Room({
	snapshot,
	token,
}: {
	snapshot: SessionSnapshot;
	token: string;
}) {
	const rate = ckb(snapshot.rateShannons);
	const cap = ckb(snapshot.capShannons);
	const isClient = snapshot.role === "client";
	const otherPresent = isClient
		? snapshot.presence.freelancer
		: snapshot.presence.client;
	const presence = isClient
		? otherPresent
			? `${snapshot.freelancerName} is here`
			: `Waiting for ${snapshot.freelancerName} to open the link`
		: otherPresent
			? `${snapshot.clientName} is here`
			: `Waiting for ${snapshot.clientName} to open the link`;

	return (
		<main className="room">
			<section className="state-block" aria-live="polite">
				{isClient ? (
					<ClientState
						snapshot={snapshot}
						token={token}
						rate={rate}
						ready={otherPresent}
					/>
				) : (
					<>
						<h1>You're invited to a paid call</h1>
						<p className="detail">
							{snapshot.clientName} pays you {rate} at the start of each minute,
							up to {snapshot.capMinutes} minutes.
						</p>
						<p className="detail">
							Keep this page open. Payments only send while you're here.
						</p>
						<p className="status-line">
							Waiting for {snapshot.clientName} to start
						</p>
					</>
				)}
			</section>
			<aside className="room-side">
				<dl className="terms">
					<div>
						<dt>Rate</dt>
						<dd>{rate} per minute</dd>
					</div>
					<div>
						<dt>Cap</dt>
						<dd>
							{snapshot.capMinutes} minutes · {cap}
						</dd>
					</div>
					<div>
						<dt>Most at risk on a dropped call</dt>
						<dd>{rate} (one minute)</dd>
					</div>
					<div>
						<dt>{isClient ? "Your expert" : "Client"}</dt>
						<dd className="presence">
							<span
								className={otherPresent ? "dot present" : "dot"}
								aria-hidden="true"
							/>
							{presence}
						</dd>
					</div>
				</dl>
				{isClient ? <InviteLink id={snapshot.id} /> : null}
			</aside>
		</main>
	);
}

function ClientState({
	snapshot,
	token,
	rate,
	ready,
}: {
	snapshot: SessionSnapshot;
	token: string;
	rate: string;
	ready: boolean;
}) {
	const reasonId = useId();
	const [busy, setBusy] = useState<"start" | "stop" | null>(null);
	const [error, setError] = useState<string | null>(null);

	async function run(action: "start" | "stop") {
		setBusy(action);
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

	return (
		<>
			<h1>
				{ready
					? "Ready when you are"
					: `Waiting for ${snapshot.freelancerName} to join`}
			</h1>
			<p className="detail">
				{ready
					? `You'll pay ${rate} at the start of each minute, up to ${snapshot.capMinutes} minutes.`
					: "Send them the link. Payments can only start while they have this page open."}
			</p>
			{error ? (
				<p className="form-error" role="alert">
					{error}
				</p>
			) : null}
			<button
				type="button"
				className="primary primary-inline"
				disabled={!ready || busy !== null}
				aria-busy={busy === "start"}
				aria-describedby={ready ? undefined : reasonId}
				onClick={() => run("start")}
			>
				{busy === "start"
					? "Starting call…"
					: `Start · pay first minute ${rate}`}
			</button>
			{ready ? null : (
				<p id={reasonId} className="reason">
					Starts when {snapshot.freelancerName} is here
				</p>
			)}
			<button
				type="button"
				className="tertiary"
				disabled={busy !== null}
				onClick={() => run("stop")}
			>
				{busy === "stop" ? "Cancelling session…" : "Cancel session"}
			</button>
		</>
	);
}

function InviteLink({ id }: { id: string }) {
	const invite = sessionStorage.getItem(`sh:${id}:invite`);
	if (!invite) {
		return null;
	}
	const link = `${window.location.origin}/s/${id}#k=${encodeURIComponent(invite)}`;
	return <CopyField label="Your expert's link" value={link} />;
}

function ckb(shannons: string): string {
	return `${formatCkb(BigInt(shannons))}\u00a0CKB`;
}
