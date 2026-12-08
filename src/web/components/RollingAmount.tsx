import { useEffect, useRef, useState } from "react";

type Glyph = {
	id: string;
	char: string;
	from: string | null;
	roll: boolean;
	delay: number;
};

export function RollingAmount({
	value,
	className,
	unit = "CKB",
}: {
	value: string;
	className: string;
	unit?: string;
}) {
	const previous = useRef<string | null>(null);
	const [glyphs, setGlyphs] = useState<Glyph[]>(() => quietGlyphs(value));
	const [sign, setSign] = useState(0);

	useEffect(() => {
		const prior = previous.current;
		previous.current = value;
		setGlyphs(prior === null ? quietGlyphs(value) : rollGlyphs(prior, value));
		if (prior !== null && prior !== value) {
			setSign((current) => current + 1);
		}
	}, [value]);

	useEffect(() => {
		if (sign < 1) {
			return;
		}
		const timer = window.setTimeout(() => setSign(0), 1520);
		return () => window.clearTimeout(timer);
	}, [sign]);

	useEffect(() => {
		if (!glyphs.some((glyph) => glyph.roll)) {
			return;
		}
		const motion = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		const duration = motion ? 140 : 560;
		const wait = duration + Math.max(...glyphs.map((glyph) => glyph.delay));
		const timer = window.setTimeout(() => setGlyphs(quietGlyphs(value)), wait);
		return () => window.clearTimeout(timer);
	}, [glyphs, value]);

	return (
		<p className={className}>
			<span className="amount-read">
				{value} {unit}
			</span>
			<span className="amount-figure">
				<span className="amount-num" aria-hidden="true">
					{glyphs.map((glyph) => (
						<span className="digit" key={glyph.id}>
							{glyph.from !== null ? (
								<span
									className="digit-out"
									style={{ animationDelay: `${glyph.delay}ms` }}
								>
									{glyph.from}
								</span>
							) : null}
							<span
								className={
									glyph.roll
										? glyph.from === null
											? "digit-in is-new"
											: "digit-in"
										: undefined
								}
								style={
									glyph.roll && glyph.from !== null
										? { animationDelay: `${glyph.delay}ms` }
										: undefined
								}
							>
								{glyph.char}
							</span>
						</span>
					))}
				</span>
				<span
					key={sign}
					className={sign > 0 ? "amount-sig is-drawing" : "amount-sig"}
					aria-hidden="true"
				/>
			</span>
			<span className="amount-unit" aria-hidden="true">
				&nbsp;{unit}
			</span>
		</p>
	);
}

function quietGlyphs(value: string): Glyph[] {
	return [...value].map((char, index) => ({
		id: slotId(value.length, index, char, "stay"),
		char,
		from: null,
		roll: false,
		delay: 0,
	}));
}

function rollGlyphs(previous: string, next: string): Glyph[] {
	if (previous === next) {
		return quietGlyphs(next);
	}
	const offset = next.length - previous.length;
	const glyphs: Glyph[] = [...next].map((char, index) => {
		const fromIndex = index - offset;
		const from = fromIndex >= 0 ? previous[fromIndex] : null;
		const roll = from !== char;
		const shownFrom = roll ? from : null;
		return {
			id: slotId(next.length, index, char, shownFrom ?? "stay"),
			char,
			from: shownFrom,
			roll,
			delay: 0,
		};
	});
	const rolling = glyphs.filter((glyph) => glyph.roll && glyph.from !== null);
	for (let index = 0; index < rolling.length; index += 1) {
		const step = Math.min(rolling.length - 1 - index, 3);
		rolling[index].delay = step * 40;
	}
	return glyphs;
}

function slotId(
	length: number,
	index: number,
	char: string,
	from: string,
): string {
	return `${length - index}:${char}:${from}`;
}
