import { describe, expect, test } from 'vitest';
import { findCallsignDxcc, parseCallsign } from './callsign';
import { findDxcc } from './dxcc-util';

describe('findCallsignDxcc', () => {
	test.each([
		// Plain callsigns and modifiers
		['S52KJ', 'Slovenia'],
		['s52kj/p', 'Slovenia'],
		['S52KJ/A/P', 'Slovenia'],
		['S52KJ/M', 'Slovenia'], // M is also England
		['S52KJ/LH', 'Slovenia'], // LH is also Norway
		['2E0ABC/P', 'England'],
		// Location prefix
		['SV/S52KJ/P', 'Greece'],
		['VP2E/K1ABC', 'Anguilla'],
		['KH6/W1AW', 'Hawaii'],
		// Location suffix
		['W1AW/KH6', 'Hawaii'],
		['S52KJ/SV', 'Greece'],
		['K1ABC/VP2E', 'Anguilla'], // both parts look like callsigns, the shorter is the location
		['S52KJ/VK9X/P', 'Christmas Island'],
		// Exceptions
		['SV2RSG/A', 'Mount Athos'],
		['SV2RSG/A/P', 'Mount Athos'],
		['TO5M/P', 'St. Martin'],
		['4U1UN/P', 'United Nations HQ'],
		['TO5MX', 'France'],
		// Incomplete input falls back to a prefix lookup
		['S5', 'Slovenia'],
		['SV/', 'Greece']
	])('%s -> %s', (callsign, name) => {
		expect(findCallsignDxcc(callsign)?.name).toBe(name);
	});

	test.each(['S52KJ/MM', 'S52KJ/AM', 'SV/S52KJ/MM', 'QQ/S52KJ', 'XX7KJ', ''])(
		'%s -> none',
		(callsign) => {
			expect(findCallsignDxcc(callsign)).toBe(null);
		}
	);

	test('location uses its own zones', () => {
		expect(findCallsignDxcc('W6/K1ABC')?.cqz).toBe(3);
		expect(findCallsignDxcc('K1ABC')?.cqz).toBe(5);
	});
});

describe('parseCallsign', () => {
	const roles = (callsign: string) =>
		parseCallsign(callsign)
			?.parts.map((p) => `${p.role}:${p.text}`)
			.join(' ');

	test.each([
		['S52KJ', 'base:S52KJ'],
		['SV/S52KJ/P', 'location:SV base:S52KJ modifier:P'],
		['W1AW/KH6/QRP', 'base:W1AW location:KH6 modifier:QRP'],
		['K1ABC/VP2E', 'base:K1ABC location:VP2E'],
		['SV2RSG/A/P', 'exception:SV2RSG exception:A modifier:P'],
		['S52KJ/MM', 'base:S52KJ modifier:MM'],
		['//SV//S52KJ//', 'location:SV base:S52KJ']
	])('%s', (callsign, expected) => {
		expect(roles(callsign)).toBe(expected);
	});

	test.each(['', '/', 'S5', 'S52', 'SV/S52', 'A/B/S52KJ'])('%s is not a full callsign', (c) => {
		expect(parseCallsign(c)).toBe(null);
	});

	test('details', () => {
		const parsed = parseCallsign('SV/S52KJ/P/MM')!;
		expect(parsed.base).toBe('S52KJ');
		expect(parsed.basePrefix).toBe('S52');
		expect(parsed.home?.entity.name).toBe('Slovenia');
		expect(parsed.location).toBe('SV');
		expect(parsed.locationDxcc?.entity.name).toBe('Greece');
		expect(parsed.mobile).toBe('MM');
		expect(parsed.modifiers).toEqual(['P', 'MM']);
		expect(parsed.dxcc).toBe(null);
	});

	test('unknown location', () => {
		const parsed = parseCallsign('QQ/S52KJ')!;
		expect(parsed.location).toBe('QQ');
		expect(parsed.locationDxcc).toBe(null);
		expect(parsed.home?.entity.name).toBe('Slovenia');
		expect(parsed.dxcc).toBe(null);
	});

	test('exception', () => {
		const parsed = parseCallsign('SV2RSG/A/P')!;
		expect(parsed.exception).toEqual(findDxcc('SV2RSG/A'));
		expect(parsed.base).toBe(null);
		expect(parsed.modifiers).toEqual(['P']);
		expect(parsed.dxcc?.name).toBe('Mount Athos');
	});
});
