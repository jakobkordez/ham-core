import { findDxcc, parseCallsign, type DxccEntity, type ParsedCallsign } from '@ham-core/fast-dxcc';

export type SegmentKind =
	/** The callsign is listed as an exception in the country files */
	| 'exact'
	/** Location the station is operating from, e.g. `SV` in `SV/S52KJ` or `KH6` in `W1AW/KH6` */
	| 'location'
	/** Prefix of the base callsign, e.g. `S52` in `S52KJ` */
	| 'prefix'
	/** Suffix after a slash, e.g. `P` in `S52KJ/P` */
	| 'modifier'
	/** Slash between parts */
	| 'separator'
	/** Text without a special meaning */
	| 'plain';

export interface CallsignSegment {
	text: string;
	kind: SegmentKind;
}

export type EntityRole =
	/** The whole callsign is listed as an exception in the country files */
	| 'exact'
	/** Where a station with a location prefix or suffix is operating from */
	| 'operating'
	/** Where the base callsign is issued */
	| 'licensed'
	/** Operating from the entity the callsign is issued in */
	| 'entity'
	/** Incomplete callsign, best match for what has been typed so far */
	| 'partial';

export interface EntityMatch {
	role: EntityRole;
	/** Which segment of the callsign this match belongs to */
	kind: SegmentKind;
	/** The part of the callsign that was matched */
	prefix: string;
	entity: DxccEntity;
}

export interface DecodedCallsign {
	/** Highlighted parts; their concatenated text always equals the uppercased input */
	segments: CallsignSegment[];
	entities: EntityMatch[];
	/** Location prefix or suffix that doesn't match any DXCC entity */
	unknownLocation: string | null;
	/** Maritime and aeronautical mobile stations don't count for any DXCC entity */
	noDxcc: 'MM' | 'AM' | null;
	/** Remaining suffixes, e.g. `P` or `QRP` */
	modifiers: string[];
}

const modifierDescriptions: Record<string, string> = {
	P: 'Portable',
	M: 'Mobile',
	MM: 'Maritime mobile',
	AM: 'Aeronautical mobile',
	QRP: 'Low power',
	A: 'Alternative location',
	B: 'Beacon',
	LH: 'Lighthouse'
};

export function getSecondarySuffixDescription(suffix: string): string {
	return modifierDescriptions[suffix] ?? 'Alternative location';
}

/**
 * Decodes a callsign like `SV/S52KJ/P` into highlighted segments and the result cards to
 * show. The parsing itself is done by `parseCallsign` from fast-dxcc.
 */
export function decodeCallsign(input: string): DecodedCallsign {
	const callsign = input.toUpperCase();
	if (!callsign) return emptyResult([]);

	const parsed = parseCallsign(callsign);
	if (!parsed) return decodeIncomplete(callsign);

	const result: DecodedCallsign = {
		...emptyResult(buildSegments(callsign, parsed)),
		noDxcc: parsed.mobile,
		modifiers: parsed.modifiers.filter((m) => m !== parsed.mobile)
	};

	if (parsed.exception) {
		const prefix = parsed.parts
			.filter((p) => p.role === 'exception')
			.map((p) => p.text)
			.join('/');
		result.entities.push({ role: 'exact', kind: 'exact', prefix, entity: parsed.exception.entity });
		return result;
	}

	const { base, basePrefix, home, location, locationDxcc, mobile } = parsed;

	if (location && !mobile) {
		if (!locationDxcc) {
			result.unknownLocation = location;
		} else {
			// Same entity (W6/K1ABC): one card, with the zones of the location
			const sameEntity = home?.entity.id === locationDxcc.entity.id;
			result.entities.push({
				role: sameEntity ? 'entity' : 'operating',
				kind: 'location',
				prefix: location,
				entity: locationDxcc.entity
			});
			if (sameEntity) return result;
		}
	}

	if (home && base && basePrefix) {
		result.entities.push({
			role: location || mobile ? 'licensed' : 'entity',
			kind: home.isExact ? 'exact' : 'prefix',
			prefix: home.isExact ? base : basePrefix,
			entity: home.entity
		});
	}
	return result;
}

/** Not a full callsign yet (`S5`, `SV/`), show what the prefix matches so far */
function decodeIncomplete(callsign: string): DecodedCallsign {
	const match = findDxcc(callsign);
	if (!match) return emptyResult([{ text: callsign, kind: 'plain' }]);

	let length = match.matchLength;
	if (!callsign.includes('/')) {
		// Highlight up to the last digit, like the prefix of a full callsign (S52 rather than S5)
		const lastDigit = callsign.search(/\d[^\d]*$/);
		length = Math.max(length, lastDigit + 1);
	}
	const prefix = callsign.slice(0, length);

	const segments: CallsignSegment[] = [];
	pushSegment(segments, prefix, 'prefix');
	pushSegment(segments, callsign.slice(length), 'plain');
	return {
		...emptyResult(segments),
		entities: [{ role: 'partial', kind: 'prefix', prefix, entity: match.entity }]
	};
}

/** Walks the input including stray slashes, so the segments rebuild it exactly */
function buildSegments(callsign: string, parsed: ParsedCallsign): CallsignSegment[] {
	const { parts, home, basePrefix } = parsed;
	const segments: CallsignSegment[] = [];
	let index = 0; // index of the next part

	for (const token of callsign.split(/(\/)/)) {
		if (!token) continue;

		if (token === '/') {
			const insideException =
				parts[index - 1]?.role === 'exception' && parts[index]?.role === 'exception';
			pushSegment(segments, token, insideException ? 'exact' : 'separator');
			continue;
		}

		const { role } = parts[index++];
		if (role === 'exception') {
			pushSegment(segments, token, 'exact');
		} else if (role !== 'base') {
			pushSegment(segments, token, role);
		} else if (home?.isExact) {
			pushSegment(segments, token, 'exact');
		} else if (home && basePrefix) {
			pushSegment(segments, basePrefix, 'prefix');
			pushSegment(segments, token.slice(basePrefix.length), 'plain');
		} else {
			pushSegment(segments, token, 'plain');
		}
	}
	return segments;
}

function pushSegment(segments: CallsignSegment[], text: string, kind: SegmentKind) {
	if (!text) return;
	const last = segments.at(-1);
	if (last?.kind === kind) last.text += text;
	else segments.push({ text, kind });
}

function emptyResult(segments: CallsignSegment[]): DecodedCallsign {
	return { segments, entities: [], unknownLocation: null, noDxcc: null, modifiers: [] };
}
