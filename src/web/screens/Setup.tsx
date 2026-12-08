import { type FormEvent, useEffect, useId, useState } from "react";
import { formatCkb, parseCkb } from "../../shared/money.ts";
import { createSession, messageFor } from "../api.ts";
import { PaidCheck } from "../components/PayMarks.tsx";
import { SampleCall } from "./SampleCall.tsx";

const MIN_RATE = 1_000_000n;
const MAX_RATE = 10_000_000_000n;

export function Setup() {
	const [clientName, setClientName] = useState("");
	const [freelancerName, setFreelancerName] = useState("");
	const [rate, setRate] = useState("1.00");
	const [cap, setCap] = useState("30");
	const [touched, setTouched] = useState<Record<string, boolean>>({});
	const [submitted, setSubmitted] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [startedAt, setStartedAt] = useState<number | null>(null);
	const [elapsed, setElapsed] = useState(0);
	const [formError, setFormError] = useState<string | null>(null);
	const formId = useId();

	useEffect(() => {
		if (!startedAt) {
			return;
		}
		const timer = window.setInterval(() => {
			setElapsed(Math.floor((Date.now() - startedAt) / 1000));
		}, 1000);
		return () => {
			window.clearInterval(timer);
		};
	}, [startedAt]);

	const errors = {
		clientName: nameError(
			clientName,
			"Add your name so your expert knows who is calling.",
		),
		freelancerName: nameError(freelancerName, "Add your expert's name."),
		rate: rateError(rate),
		cap: capError(cap),
	};
	const visible = (field: keyof typeof errors) =>
		(submitted || touched[field]) && errors[field] ? errors[field] : null;
	const quote = quoteSession(rate, cap);
	const reason =
		errors.clientName ?? errors.freelancerName ?? errors.rate ?? errors.cap;
	const buttonLabel = submitting
		? elapsed >= 3
			? `Funding session… ${elapsed} s`
			: "Funding session…"
		: quote
			? `Fund session · ${quote.total}`
			: "Fund session";

	async function onSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setSubmitted(true);
		setFormError(null);
		if (reason || !quote || submitting) {
			const field = errors.clientName
				? `${formId}-client`
				: errors.freelancerName
					? `${formId}-freelancer`
					: errors.rate
						? `${formId}-rate`
						: `${formId}-cap`;
			document.getElementById(field)?.focus();
			return;
		}
		setSubmitting(true);
		setStartedAt(Date.now());
		setElapsed(0);
		try {
			const created = await createSession({
				clientName: clientName.trim(),
				freelancerName: freelancerName.trim(),
				rateCkb: normalizeRate(rate),
				capMinutes: Number(cap.trim()),
			});
			sessionStorage.setItem(
				`sh:${created.sessionId}:invite`,
				created.freelancerToken,
			);
			window.location.assign(
				`/s/${created.sessionId}#k=${encodeURIComponent(created.clientToken)}`,
			);
		} catch (error) {
			setSubmitting(false);
			setStartedAt(null);
			setFormError(
				messageFor(error instanceof Error ? error.message : "unknown"),
			);
		}
	}

	return (
		<>
			<main className="landing">
				<div className="landing-copy">
					<h1>Pay your expert by the minute.</h1>
					<p className="subhead">
						Set a price per minute. StreamHire pays one minute at a time while
						you talk. Stop whenever you like.
					</p>
					<p className="settled-note">
						If the call drops, you lose one minute at most.
					</p>
				</div>
				<SampleCall />
				<form className="sheet" onSubmit={onSubmit} noValidate>
					<h2>Set up a paid call</h2>
					<div className="field-row">
						<Field
							id={`${formId}-client`}
							label="Your name"
							value={clientName}
							error={visible("clientName")}
							onBlur={() =>
								setTouched((current) => ({ ...current, clientName: true }))
							}
							onChange={setClientName}
						/>
						<Field
							id={`${formId}-freelancer`}
							label="Your expert's name"
							value={freelancerName}
							error={visible("freelancerName")}
							onBlur={() =>
								setTouched((current) => ({ ...current, freelancerName: true }))
							}
							onChange={setFreelancerName}
						/>
					</div>
					<Field
						id={`${formId}-rate`}
						label="Price per minute"
						value={rate}
						suffix="CKB"
						inputMode="decimal"
						error={visible("rate")}
						helper="CKB is the money this demo pays in. Test CKB is free."
						onBlur={() => {
							setTouched((current) => ({ ...current, rate: true }));
							const amount = readRate(rate);
							if (amount !== null) {
								setRate(formatCkb(amount));
							}
						}}
						onChange={setRate}
					/>
					<div className={visible("cap") ? "field invalid" : "field"}>
						<label htmlFor={`${formId}-cap`}>Most you'll spend</label>
						<div className="stepper">
							<button
								type="button"
								aria-label="5 fewer minutes"
								onClick={() => setCap(stepCap(cap, -5))}
							>
								<MinusIcon />
							</button>
							<div className="control stepper-value">
								<input
									id={`${formId}-cap`}
									value={cap}
									inputMode="numeric"
									aria-invalid={visible("cap") ? true : undefined}
									aria-describedby={`${formId}-cap-help`}
									onBlur={() =>
										setTouched((current) => ({ ...current, cap: true }))
									}
									onChange={(event) => setCap(event.target.value)}
								/>
								<span>minutes</span>
							</div>
							<button
								type="button"
								aria-label="5 more minutes"
								onClick={() => setCap(stepCap(cap, 5))}
							>
								<PlusIcon />
							</button>
						</div>
						<p id={`${formId}-cap-help`}>
							The call stops by itself when you reach this limit.
						</p>
						{visible("cap") ? (
							<p className="field-error">{visible("cap")}</p>
						) : null}
					</div>
					<dl className="summary">
						<div>
							<dt>Total for {quote ? readCap(cap) : "—"} minutes</dt>
							<dd className="summary-total">{quote ? quote.total : "—"}</dd>
						</div>
						<div>
							<dt>Most you can lose if the call drops</dt>
							<dd>{quote ? quote.rate : "—"}</dd>
						</div>
					</dl>
					{formError ? (
						<p className="form-error" role="alert">
							{formError}
						</p>
					) : null}
					<button
						className="primary"
						type="submit"
						disabled={submitting}
						aria-busy={submitting}
						aria-describedby={
							submitted && reason ? `${formId}-reason` : undefined
						}
					>
						{buttonLabel}
					</button>
					<p className="setup-note">You only pay for the minutes you use.</p>
					{submitted && reason && !submitting ? (
						<p id={`${formId}-reason`} className="reason">
							{reason}
						</p>
					) : null}
				</form>
			</main>
			<section className="how" id="how" aria-labelledby="how-title">
				<div className="band">
					<h2 id="how-title">How it works</h2>
					<ol className="how-steps">
						<li className="step">
							<span className="step-n" aria-hidden="true">
								1
							</span>
							<div className="step-body">
								<h3>Set your price</h3>
								<p>
									Pick a price per minute and the most you'll spend. You fund
									the session once.
								</p>
							</div>
							<div className="step-art art-terms" aria-hidden="true">
								<span>1.00&nbsp;CKB</span> per minute
								<span className="art-sep" />
								up to <span>30</span> minutes
							</div>
						</li>
						<li className="step">
							<span className="step-n" aria-hidden="true">
								2
							</span>
							<div className="step-body">
								<h3>Send your expert the link</h3>
								<p>
									They open it next to your video call. Nothing is paid until
									you both have the page open and you press Start.
								</p>
							</div>
							<div className="step-art art-link" aria-hidden="true">
								<span className="art-label">Invite link</span>
								<span className="pid">streamhire.app/j/k4p9x2</span>
							</div>
						</li>
						<li className="step">
							<span className="step-n" aria-hidden="true">
								3
							</span>
							<div className="step-body">
								<h3>Talk. Each minute is paid as it starts.</h3>
								<p>
									Pause or stop whenever you like. The screen only counts money
									that has arrived.
								</p>
							</div>
							<div className="step-art art-row" aria-hidden="true">
								<PaidCheck />
								<span>Minute 1 paid</span>
								<span className="art-amt">1.00&nbsp;CKB</span>
							</div>
						</li>
					</ol>
				</div>
			</section>
			<section className="why" aria-labelledby="why-title">
				<div className="band why-grid">
					<div>
						<h2 id="why-title">Paying by the minute is fair to both of you</h2>
						<p className="why-big">
							If the call drops, nobody loses more than{" "}
							<span className="u-brand">one minute</span> of money.
						</p>
					</div>
					<div className="why-sides">
						<div className="why-side">
							<p className="why-who">For you</p>
							<p>
								You never pay for time you didn't use. When you stop, the
								payments stop.
							</p>
						</div>
						<div className="why-side">
							<p className="why-who">For your expert</p>
							<p>
								They are paid as they go, one minute at a time. No chasing an
								invoice after the call.
							</p>
						</div>
					</div>
				</div>
			</section>
		</>
	);
}

function Field({
	id,
	label,
	value,
	suffix,
	inputMode,
	error,
	helper,
	onBlur,
	onChange,
}: {
	id: string;
	label: string;
	value: string;
	suffix?: string;
	inputMode?: "decimal" | "numeric";
	error: string | null;
	helper?: string;
	onBlur: () => void;
	onChange: (value: string) => void;
}) {
	const errorId = `${id}-error`;
	const helperId = `${id}-help`;
	const describedBy = [helper ? helperId : null, error ? errorId : null]
		.filter(Boolean)
		.join(" ");
	return (
		<div className={error ? "field invalid" : "field"}>
			<label htmlFor={id}>{label}</label>
			<div className="control">
				<input
					id={id}
					value={value}
					inputMode={inputMode}
					aria-invalid={error ? true : undefined}
					aria-describedby={describedBy || undefined}
					onBlur={onBlur}
					onChange={(event) => onChange(event.target.value)}
				/>
				{suffix ? <span>{suffix}</span> : null}
			</div>
			{helper ? <p id={helperId}>{helper}</p> : null}
			{error ? (
				<p id={errorId} className="field-error">
					{error}
				</p>
			) : null}
		</div>
	);
}

function quoteSession(
	rate: string,
	cap: string,
): { rate: string; total: string } | null {
	const amount = readRate(rate);
	const minutes = readCap(cap);
	if (amount === null || minutes === null) {
		return null;
	}
	return {
		rate: `${formatCkb(amount)}\u00a0CKB`,
		total: `${formatCkb(amount * BigInt(minutes))}\u00a0CKB`,
	};
}

function stepCap(value: string, delta: number): string {
	const current = readCap(value) ?? 30;
	return String(Math.min(120, Math.max(1, current + delta)));
}

function MinusIcon() {
	return (
		<svg viewBox="0 0 16 16" aria-hidden="true">
			<path
				d="M3.5 8h9"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
		</svg>
	);
}

function PlusIcon() {
	return (
		<svg viewBox="0 0 16 16" aria-hidden="true">
			<path
				d="M3.5 8h9M8 3.5v9"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
			/>
		</svg>
	);
}

function nameError(value: string, empty: string): string | null {
	const trimmed = value.trim();
	if (trimmed.length < 1) {
		return empty;
	}
	if (trimmed.length > 40) {
		return "Use 40 characters or fewer.";
	}
	return null;
}

function rateError(value: string): string | null {
	const normalized = normalizeRate(value);
	if (!normalized) {
		return "Enter a price of at least 0.01 CKB per minute.";
	}
	try {
		const amount = parseCkb(normalized, 2);
		if (amount < MIN_RATE) {
			return "Enter a price of at least 0.01 CKB per minute.";
		}
		if (amount > MAX_RATE) {
			return "Enter a price of at most 100.00 CKB per minute.";
		}
		return null;
	} catch (error) {
		if (error instanceof RangeError && /decimal/i.test(error.message)) {
			return "Use up to 2 decimal places.";
		}
		return "Enter a price of at least 0.01 CKB per minute.";
	}
}

function capError(value: string): string | null {
	if (!/^\d+$/.test(value.trim())) {
		return "Enter a minute limit from 1 to 120.";
	}
	const minutes = Number(value.trim());
	if (minutes < 1 || minutes > 120) {
		return "Enter a minute limit from 1 to 120.";
	}
	return null;
}

function readRate(value: string): bigint | null {
	return rateError(value) ? null : parseCkb(normalizeRate(value), 2);
}

function readCap(value: string): number | null {
	return capError(value) ? null : Number(value.trim());
}

function normalizeRate(value: string): string {
	return value
		.trim()
		.replace(/ckb/gi, "")
		.replace(/\s+/g, "")
		.replace(",", ".");
}
