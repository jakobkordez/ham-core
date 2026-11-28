import { findDxcc, type DxccEntity, type DxccResult } from './dxcc-util';

export type CallsignPartRole =
	/** Part of a callsign listed as an exception, e.g. both parts of `SV2RSG/A` */
	| 'exception'
	/** Where the station is operating from, e.g. `SV` in `SV/S52KJ` or `KH6` in `W1AW/KH6` */
	| 'location'
	/** The callsign itself, e.g. `S52KJ` in `SV/S52KJ/P` */
	| 'base'
	/** Any other suffix, e.g. `P` or `QRP` */
	| 'modifier';

export interface CallsignPart {
	text: string;
	role: CallsignPartRole;
}

export interface ParsedCallsign {
	/** Slash separated parts of the callsign in order, empty parts are left out */
	parts: CallsignPart[];
	/** Exception matching the whole callsign or its leading parts (`SV2RSG/A/P` is Mount Athos) */
	exception: DxccResult | null;
	/** The base callsign, e.g. `S52KJ` in `SV/S52KJ/P`. `null` for exceptions. */
	base: string | null;
	/** Prefix of the base callsign up to and including the last digit, e.g. `S52` in `S52KJ` */
	basePrefix: string | null;
	/** Entity the base callsign is issued in */
	home: DxccResult | null;
	/** Location prefix or suffix, e.g. `SV` in `SV/S52KJ` or `KH6` in `W1AW/KH6` */
	location: string | null;
	/** Entity of the location, `null` if it doesn't match any */
	locationDxcc: DxccResult | null;
	/** Maritime or aeronautical mobile, which don't count for any DXCC entity */
	mobile: 'MM' | 'AM' | null;
	/** Suffixes other than the location, e.g. `P` or `MM` */
	modifiers: string[];
	/**
	 * Entity the station counts for: the exception, else the location, else the home entity.
	 * `null` for maritime and aeronautical mobile, unknown locations and unknown callsigns.
	 */
	dxcc: DxccEntity | null;
}

/** A complete callsign rather than just a prefix: ends with a digit followed by letters */
const basePattern = /^[A-Z\d]+\d+[A-Z]+$/;
/** Splits a callsign into its prefix (up to and including the last digit) and suffix */
const prefixPattern = /^(.*\d)[A-Z]+$/;
/** Longest prefix that can appear as a location suffix, e.g. `VK9X` in `S52KJ/VK9X` */
const maxLocationLength = 4;

/**
 * Suffixes with their own meaning. These are never treated as a location even when they
 * match a prefix (`M` is England, `LH` is Norway).
 */
const modifiers = new Set(['P', 'M', 'MM', 'AM', 'QRP', 'A', 'B', 'LH']);

/**
 * Parses a callsign like `SV/S52KJ/P` into its parts and finds the DXCC entities involved.
 *
 * - An exception listed in the country files wins (`SV2RSG/A` is Mount Athos, not Greece).
 * - The base callsign is the longest part that looks like a callsign. A shorter part in
 *   front of it, or a known prefix after it, is the location (`K1ABC/VP2E` is Anguilla).
 * - `/MM` and `/AM` stations don't count for any DXCC entity.
 *
 * Returns `null` if the input isn't a complete callsign (e.g. just a prefix like `S5`).
 */
export function parseCallsign(callsign: string): ParsedCallsign | null {
	const parts = callsign.toUpperCase().split('/').filter(Boolean);
	if (parts.length === 0) return null;
	return parseException(parts) ?? parseStructured(parts);
}

/**
 * The DXCC entity a callsign counts for, taking location prefixes and suffixes into
 * account (`K1ABC/VP2E` is Anguilla, `S52KJ/MM` is none). Falls back to a prefix lookup
 * if the input isn't a complete callsign.
 */
export function findCallsignDxcc(callsign: string): DxccEntity | null {
	const parsed = parseCallsign(callsign);
	if (parsed) return parsed.dxcc;
	return findDxcc(callsign)?.entity ?? null;
}

/** The longest leading run of parts that is listed as an exact callsign */
function parseException(parts: string[]): ParsedCallsign | null {
	for (let length = parts.length; length > 0; length--) {
		const exception = findDxcc(parts.slice(0, length).join('/'));
		if (!exception?.isExact) continue;

		const rest = parts.slice(length);
		const mobile = getMobile(rest);
		return {
			parts: parts.map((text, i) => ({ text, role: i < length ? 'exception' : 'modifier' })),
			exception,
			base: null,
			basePrefix: null,
			home: null,
			location: null,
			locationDxcc: null,
			mobile,
			modifiers: rest,
			dxcc: mobile ? null : exception.entity
		};
	}
	return null;
}

/** `[location/]base[/location][/modifier...]` */
function parseStructured(parts: string[]): ParsedCallsign | null {
	// The longest callsign-like part is the base, so in K1ABC/VP2E the shorter VP2E is the
	// location. Ties go to the later part, as prefix style (LOCATION/CALL) is the norm.
	let baseIndex = -1;
	parts.forEach((part, i) => {
		if (basePattern.test(part) && (baseIndex < 0 || part.length >= parts[baseIndex].length)) {
			baseIndex = i;
		}
	});
	// At most one part (the location) can come before the base
	if (baseIndex < 0 || baseIndex > 1) return null;

	const roles: CallsignPartRole[] = [];
	const rest: string[] = [];
	let location: string | null = null;

	if (baseIndex === 1) {
		location = parts[0];
		roles[0] = 'location';
	}
	roles[baseIndex] = 'base';
	for (let i = baseIndex + 1; i < parts.length; i++) {
		if (!location && isLocationSuffix(parts[i])) {
			location = parts[i];
			roles[i] = 'location';
		} else {
			rest.push(parts[i]);
			roles[i] = 'modifier';
		}
	}

	const base = parts[baseIndex];
	const home = findDxcc(base);
	const locationDxcc = location ? findDxcc(location) : null;
	const mobile = getMobile(rest);

	let dxcc: DxccEntity | null = null;
	if (!mobile) dxcc = location ? (locationDxcc?.entity ?? null) : (home?.entity ?? null);

	return {
		parts: parts.map((text, i) => ({ text, role: roles[i] })),
		exception: null,
		base,
		basePrefix: base.match(prefixPattern)![1],
		home,
		location,
		locationDxcc,
		mobile,
		modifiers: rest,
		dxcc
	};
}

function isLocationSuffix(part: string): boolean {
	return !modifiers.has(part) && part.length <= maxLocationLength && findDxcc(part) !== null;
}

function getMobile(suffixes: string[]): 'MM' | 'AM' | null {
	if (suffixes.includes('MM')) return 'MM';
	if (suffixes.includes('AM')) return 'AM';
	return null;
}
