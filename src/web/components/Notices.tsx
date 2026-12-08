const NOT_IN_DEMO = [
	"Cashing out to a bank",
	"Tax forms",
	"ID checks",
	"Disputes",
] as const;

const REAL = [
	"Paying by the minute",
	"Pausing and resuming",
	"Stopping at any time",
	"Your spending limit",
	"A receipt for every minute",
] as const;

export function TestnetBanner() {
	return (
		<div className="banner">
			<p className="banner-full">
				This is a demo. It pays with free test money, so no real money moves.{" "}
				<a href="#honesty">What's real</a>
			</p>
			<p className="banner-short">
				Demo with free test CKB. No real money moves.
			</p>
		</div>
	);
}

export function NotInThisDemo() {
	return (
		<section id="honesty" className="honesty">
			<div>
				<h2>What's real in this demo</h2>
				<ul>
					{REAL.map((item) => (
						<li key={item}>{item}</li>
					))}
				</ul>
			</div>
			<div>
				<h2>Not part of this demo</h2>
				<ul>
					{NOT_IN_DEMO.map((item) => (
						<li key={item}>{item}</li>
					))}
				</ul>
			</div>
		</section>
	);
}
