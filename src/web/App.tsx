import { useEffect, useState } from "react";
import type { SessionSnapshot } from "../shared/types.ts";
import { useSessionStream } from "./api.ts";
import { NotInThisDemo, TestnetBanner } from "./components/Notices.tsx";
import { Room } from "./screens/Room.tsx";
import { Setup } from "./screens/Setup.tsx";

export function App() {
	const [route, setRoute] = useState(readRoute);

	useEffect(() => {
		const onChange = () => {
			setRoute(readRoute());
		};
		window.addEventListener("popstate", onChange);
		return () => {
			window.removeEventListener("popstate", onChange);
		};
	}, []);

	let content = (
		<main className="missing">
			<a href="/">Back to StreamHire</a>
		</main>
	);
	if (route.kind === "setup") {
		content = <Setup />;
	} else if (route.kind === "session") {
		content = <Session id={route.id} />;
	}

	return (
		<>
			<TestnetBanner />
			<header className="masthead">
				<a className="wordmark" href="/">
					<img src="/brand/mark-color.svg" alt="" width="28" height="28" />
					StreamHire
				</a>
				<span className="testnet-tag">Testnet</span>
			</header>
			{content}
			<NotInThisDemo />
			<p className="site-footer">
				Runs on Fiber Network, CKB testnet. No real money moves.
			</p>
		</>
	);
}

function Session({ id }: { id: string }) {
	const token = useSessionToken(id);
	const { snapshot, connected } = useSessionStream(id, token);
	if (!token) {
		return (
			<main className="missing">
				<a href="/">Back to StreamHire</a>
			</main>
		);
	}
	if (!snapshot) {
		return (
			<main className="missing" aria-live="polite">
				{connected ? "Opening the session…" : "Connecting…"}
			</main>
		);
	}
	if (snapshot.state === "waiting") {
		return <Room snapshot={snapshot} token={token} />;
	}
	return <Live snapshot={snapshot} />;
}

function useSessionToken(id: string): string | null {
	const key = `sh:${id}`;
	const fromHash = new URLSearchParams(window.location.hash.slice(1)).get("k");
	if (fromHash) {
		sessionStorage.setItem(key, fromHash);
	}
	const token = fromHash ?? sessionStorage.getItem(key);

	useEffect(() => {
		if (window.location.hash) {
			window.history.replaceState(
				null,
				"",
				window.location.pathname + window.location.search,
			);
		}
	}, []);

	return token;
}

function Live({ snapshot }: { snapshot: SessionSnapshot }) {
	return (
		<main className="room">
			<section className="state-block" aria-live="polite">
				<h1>
					{snapshot.state === "ended" ? "Session ended" : "Call in progress"}
				</h1>
				<p className="detail">
					{snapshot.settledMinutes} of {snapshot.capMinutes} minutes settled.
				</p>
			</section>
		</main>
	);
}

function readRoute():
	| { kind: "setup" }
	| { kind: "session"; id: string }
	| { kind: "missing" } {
	if (window.location.pathname === "/") {
		return { kind: "setup" };
	}
	const match = window.location.pathname.match(/^\/s\/([^/]+)\/?$/);
	if (match?.[1]) {
		return { kind: "session", id: decodeURIComponent(match[1]) };
	}
	return { kind: "missing" };
}
