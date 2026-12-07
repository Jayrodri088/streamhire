const MOCKED = ["Fiat cash-out", "Tax", "KYC", "Disputes"] as const;

const REAL = [
	"Testnet funding",
	"Per-minute payments",
	"Pause",
	"Stop",
	"Cap",
	"Live receipt",
] as const;

export function TestnetBanner() {
	return (
		<div className="banner">
			<p className="banner-full">
				Testnet. Every payment here uses test CKB, which has no cash value.{" "}
				<a href="#honesty">What's real</a>
			</p>
			<p className="banner-short">Testnet: test CKB only, no cash value.</p>
		</div>
	);
}

export function NotInThisDemo() {
	return (
		<section id="honesty" className="honesty">
			<div>
				<h2>What's real</h2>
				<ul>
					{REAL.map((item) => (
						<li key={item}>{item}</li>
					))}
				</ul>
			</div>
			<div>
				<h2>Not in this demo</h2>
				<ul>
					{MOCKED.map((item) => (
						<li key={item}>
							{item} <span className="mocked">Mocked</span>
						</li>
					))}
				</ul>
			</div>
		</section>
	);
}
