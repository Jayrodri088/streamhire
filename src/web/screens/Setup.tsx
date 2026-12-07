import { type FormEvent, useEffect, useId, useState } from "react";
import { formatCkb, parseCkb } from "../../shared/money.ts";
import { createSession, messageFor } from "../api.ts";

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
		clientName: nameError(clientName, "Enter your name."),
		freelancerName: nameError(freelancerName, "Enter the freelancer's name."),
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
		<main className="landing">
			<div className="landing-copy">
				<h1>Paid calls, settled every minute.</h1>
				<p className="subhead">
					Set a rate and a cap. Each minute is paid before it starts, so if the
					call drops, nobody is out more than one minute.
				</p>
				<p className="settled-note">
					Settled means the payment has arrived and can't be pulled back.
				</p>
				<ol className="steps">
					<li>
						<span>1</span> Set a per-minute rate and a cap.
					</li>
					<li>
						<span>2</span> Send the invite link to the expert you're calling.
					</li>
					<li>
						<span>3</span> Start the call. Each minute settles on its own; stop
						whenever you like.
					</li>
				</ol>
			</div>
			<form className="sheet" onSubmit={onSubmit} noValidate>
				<h2>Set up a paid call</h2>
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
					label="Freelancer's name"
					value={freelancerName}
					error={visible("freelancerName")}
					onBlur={() =>
						setTouched((current) => ({ ...current, freelancerName: true }))
					}
					onChange={setFreelancerName}
				/>
				<Field
					id={`${formId}-rate`}
					label="Rate (CKB per minute)"
					value={rate}
					suffix="CKB / min"
					inputMode="decimal"
					error={visible("rate")}
					onBlur={() => setTouched((current) => ({ ...current, rate: true }))}
					onChange={setRate}
				/>
				<Field
					id={`${formId}-cap`}
					label="Cap (minutes)"
					value={cap}
					suffix="min"
					inputMode="numeric"
					error={visible("cap")}
					helper={capHelper(cap)}
					onBlur={() => setTouched((current) => ({ ...current, cap: true }))}
					onChange={setCap}
				/>
				<p className="spend">
					Most you can spend: <strong>{quote ? quote.total : "—"}</strong>
				</p>
				<dl className="summary">
					<div>
						<dt>Rate</dt>
						<dd>{quote ? `${quote.rate} per minute` : "—"}</dd>
					</div>
					<div>
						<dt>Most at risk on a dropped call</dt>
						<dd>{quote ? `${quote.rate} (one minute)` : "—"}</dd>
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
					disabled={Boolean(reason) || submitting}
					aria-busy={submitting}
					aria-describedby={reason ? `${formId}-reason` : undefined}
				>
					{buttonLabel}
				</button>
				{reason ? (
					<p id={`${formId}-reason`} className="reason">
						{submitting ? null : reason}
					</p>
				) : null}
			</form>
		</main>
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
		return "Enter a rate of at least 0.01 CKB per minute.";
	}
	try {
		const amount = parseCkb(normalized, 2);
		if (amount < MIN_RATE) {
			return "Enter a rate of at least 0.01 CKB per minute.";
		}
		if (amount > MAX_RATE) {
			return "Enter a rate of at most 100.00 CKB per minute.";
		}
		return null;
	} catch (error) {
		if (error instanceof RangeError && /decimal/i.test(error.message)) {
			return "Use up to 2 decimal places.";
		}
		return "Enter a rate of at least 0.01 CKB per minute.";
	}
}

function capHelper(value: string): string | undefined {
	const minutes = readCap(value);
	if (minutes === null) {
		return undefined;
	}
	return minutes === 1
		? "Covers up to 1 minute."
		: `Covers up to ${minutes} minutes.`;
}

function capError(value: string): string | null {
	if (!/^\d+$/.test(value.trim())) {
		return "Enter a cap from 1 to 120 minutes.";
	}
	const minutes = Number(value.trim());
	if (minutes < 1 || minutes > 120) {
		return "Enter a cap from 1 to 120 minutes.";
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
