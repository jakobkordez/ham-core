const continents: Record<string, string> = {
	AF: 'Africa',
	AN: 'Antarctica',
	AS: 'Asia',
	EU: 'Europe',
	NA: 'North America',
	OC: 'Oceania',
	SA: 'South America'
};

export function continentName(code: string | undefined): string | undefined {
	if (!code) return undefined;
	return continents[code.toUpperCase()] ?? code;
}

/** Formats a UTC offset in hours, e.g. `5.5` -> `UTC+05:30` */
export function formatUtcOffset(offset: number): string {
	const sign = offset < 0 ? '−' : '+';
	const totalMinutes = Math.round(Math.abs(offset) * 60);
	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;
	return `UTC${sign}${pad(hours)}:${pad(minutes)}`;
}

/** Current time (HH:MM) at the given UTC offset in hours */
export function formatTimeAtOffset(offset: number, now: number = Date.now()): string {
	const date = new Date(now + Math.round(offset * 60) * 60_000);
	return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

export function formatLatitude(lat: number): string {
	return `${formatDegrees(lat)}°${lat < 0 ? 'S' : 'N'}`;
}

export function formatLongitude(long: number): string {
	return `${formatDegrees(long)}°${long < 0 ? 'W' : 'E'}`;
}

function formatDegrees(value: number): string {
	return (+Math.abs(value).toFixed(2)).toString();
}

function pad(n: number): string {
	return n.toString().padStart(2, '0');
}
