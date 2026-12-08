import { useEffect, useState } from "react";
import { PaidCheck, StatusLine } from "../components/PayMarks.tsx";
import { RollingAmount } from "../components/RollingAmount.tsx";

const START = 4;
const LOOP = 12;

export function SampleCall() {
	const [minute, setMinute] = useState(START);
	const [paying, setPaying] = useState(false);
	const [seconds, setSeconds] = useState((START - 1) * 60 + 20);
	const [epoch, setEpoch] = useState(
		() => Date.now() - ((START - 1) * 60 + 20) * 1000,
	);
	const [fresh, setFresh] = useState<number | null>(null);

	useEffect(() => {
		let paid = START;
		let sim = (START - 1) * 60 + 20;
		let busy = false;
		let payTimer = 0;
		const tick = window.setInterval(() => {
			if (busy) {
				return;
			}
			sim += 3;
			setSeconds(sim);
			if (sim < paid * 60) {
				return;
			}
			if (paid >= LOOP) {
				paid = START;
				sim = (START - 1) * 60 + 20;
				const origin = Date.now() - sim * 1000;
				setMinute(START);
				setSeconds(sim);
				setEpoch(origin);
				setPaying(false);
				setFresh(null);
				return;
			}
			busy = true;
			setPaying(true);
			const next = paid + 1;
			payTimer = window.setTimeout(() => {
				paid = next;
				busy = false;
				setMinute(next);
				setPaying(false);
				setFresh(next);
			}, 900);
		}, 200);
		return () => {
			window.clearInterval(tick);
			window.clearTimeout(payTimer);
		};
	}, []);

	const clock = clockLabel(seconds);
	const rows = [0, 1, 2].map((offset) => minute - offset).filter((n) => n > 0);

	return (
		<aside
			className="sample"
			aria-label="Preview of a live call with sample data"
		>
			<article className="sample-card">
				<header className="sample-top">
					<span className="sample-pill">
						<span className="dot present" aria-hidden="true" />
						Live call
					</span>
					<span className="sample-clock">{clock}</span>
				</header>
				<div className="sample-who">
					<span className="avatar" aria-hidden="true">
						MR
					</span>
					<div>
						<p className="sample-name">Maya Reyes</p>
						<p className="sample-sub">
							Logo feedback · 1.00&nbsp;CKB per minute
						</p>
					</div>
				</div>
				<p className="kicker">Paid so far</p>
				<RollingAmount className="sample-amount" value={minute.toFixed(2)} />
				<StatusLine kind={paying ? "paying" : "paid"} className="sample-status">
					{paying
						? `Paying for minute ${minute + 1}…`
						: `Minute ${minute} paid`}
				</StatusLine>
				<p className="receipt-label">Receipt</p>
				<ol className="receipt-list">
					{rows.map((n) => (
						<li
							className={n === fresh ? "receipt-row row-new" : "receipt-row"}
							key={n}
						>
							<div className="receipt-main">
								<p className="receipt-title">
									<PaidCheck />
									Minute {n} paid
								</p>
								<p className="receipt-meta">
									{clockTime(new Date(epoch + (n - 1) * 60_000))} · ID{" "}
									<span className="pid">{sampleId(n)}</span>
								</p>
							</div>
							<span className="receipt-amt">1.00&nbsp;CKB</span>
						</li>
					))}
				</ol>
			</article>
			<p className="sample-note">
				Sample data, sped up. One minute is paid every 4 seconds.
			</p>
		</aside>
	);
}

function clockLabel(totalSeconds: number): string {
	const total = Math.max(0, Math.floor(totalSeconds));
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const seconds = total % 60;
	const body = `${pad(minutes)}:${pad(seconds)}`;
	return hours > 0 ? `${hours}:${body}` : body;
}

function clockTime(date: Date): string {
	return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}

function sampleId(minute: number): string {
	const hex = (minute * 0x9e3779b1).toString(16).padStart(8, "0").slice(0, 8);
	return `${hex.slice(0, 4)}…${hex.slice(4)}`;
}
