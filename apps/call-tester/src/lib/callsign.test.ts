import { describe, expect, test } from 'vitest';
import { decodeCallsign, getSecondarySuffixDescription } from './callsign';

/** Compact text form of a decoded callsign so the cases below stay readable */
function summarize(callsign: string) {
	const decoded = decodeCallsign(callsign);
	return {
		segments: decoded.segments
			.map((s) => (s.kind === 'separator' ? s.text : `[${s.kind}:${s.text}]`))
			.join(''),
		entities: decoded.entities.map((e) => `${e.role} ${e.prefix}=${e.entity.name}`),
		unknownLocation: decoded.unknownLocation,
		noDxcc: decoded.noDxcc,
		modifiers: decoded.modifiers
	};
}

const expected = (
	segments: string,
	entities: string[],
	extra: Partial<{
		unknownLocation: string | null;
		noDxcc: 'MM' | 'AM' | null;
		modifiers: string[];
	}> = {}
) => ({ segments, entities, unknownLocation: null, noDxcc: null, modifiers: [], ...extra });

describe('decodeCallsign', () => {
	describe('plain callsigns', () => {
		test.each([
			['S52KJ', expected('[prefix:S52][plain:KJ]', ['entity S52=Slovenia'])],
			['s52kj', expected('[prefix:S52][plain:KJ]', ['entity S52=Slovenia'])],
			['W1AW', expected('[prefix:W1][plain:AW]', ['entity W1=United States'])],
			['UA0ABC', expected('[prefix:UA0][plain:ABC]', ['entity UA0=Asiatic Russia'])],
			['2E0ABC', expected('[prefix:2E0][plain:ABC]', ['entity 2E0=England'])],
			['3DA0ABC', expected('[prefix:3DA0][plain:ABC]', ['entity 3DA0=Kingdom of Eswatini'])],
			['XX7KJ', expected('[plain:XX7KJ]', [])]
		])('%s', (callsign, result) => {
			expect(summarize(callsign)).toEqual(result);
		});
	});

	describe('modifiers', () => {
		test.each([
			[
				'S52KJ/P',
				expected('[prefix:S52][plain:KJ]/[modifier:P]', ['entity S52=Slovenia'], {
					modifiers: ['P']
				})
			],
			[
				'S52KJ/A/P',
				expected('[prefix:S52][plain:KJ]/[modifier:A]/[modifier:P]', ['entity S52=Slovenia'], {
					modifiers: ['A', 'P']
				})
			],
			// M is also the prefix of England and LH of Norway
			[
				'S52KJ/M',
				expected('[prefix:S52][plain:KJ]/[modifier:M]', ['entity S52=Slovenia'], {
					modifiers: ['M']
				})
			],
			[
				'S52KJ/LH',
				expected('[prefix:S52][plain:KJ]/[modifier:LH]', ['entity S52=Slovenia'], {
					modifiers: ['LH']
				})
			],
			[
				'XX7KJ/QRP',
				expected('[plain:XX7KJ]/[modifier:QRP]', [], {
					modifiers: ['QRP']
				})
			]
		])('%s', (callsign, result) => {
			expect(summarize(callsign)).toEqual(result);
		});
	});

	describe('location prefix', () => {
		test.each([
			[
				'SV/S52KJ',
				expected('[location:SV]/[prefix:S52][plain:KJ]', [
					'operating SV=Greece',
					'licensed S52=Slovenia'
				])
			],
			[
				'SV/S52KJ/P',
				expected(
					'[location:SV]/[prefix:S52][plain:KJ]/[modifier:P]',
					['operating SV=Greece', 'licensed S52=Slovenia'],
					{ modifiers: ['P'] }
				)
			],
			[
				'SV/S52KJ/A',
				expected(
					'[location:SV]/[prefix:S52][plain:KJ]/[modifier:A]',
					['operating SV=Greece', 'licensed S52=Slovenia'],
					{ modifiers: ['A'] }
				)
			],
			[
				'VP2E/K1ABC',
				expected('[location:VP2E]/[prefix:K1][plain:ABC]', [
					'operating VP2E=Anguilla',
					'licensed K1=United States'
				])
			],
			[
				'KH6/W1AW',
				expected('[location:KH6]/[prefix:W1][plain:AW]', [
					'operating KH6=Hawaii',
					'licensed W1=United States'
				])
			],
			// Same entity, only the location matters (W6 is in a different CQ zone than W1)
			['W6/K1ABC', expected('[location:W6]/[prefix:K1][plain:ABC]', ['entity W6=United States'])],
			[
				'QQ/S52KJ',
				expected('[location:QQ]/[prefix:S52][plain:KJ]', ['licensed S52=Slovenia'], {
					unknownLocation: 'QQ'
				})
			]
		])('%s', (callsign, result) => {
			expect(summarize(callsign)).toEqual(result);
		});

		test('location uses its own zones', () => {
			const [entity] = decodeCallsign('W6/K1ABC').entities;
			expect(entity.entity.cqz).toBe(3);
		});
	});

	describe('location suffix', () => {
		test.each([
			[
				'W1AW/KH6',
				expected('[prefix:W1][plain:AW]/[location:KH6]', [
					'operating KH6=Hawaii',
					'licensed W1=United States'
				])
			],
			[
				'S52KJ/SV',
				expected('[prefix:S52][plain:KJ]/[location:SV]', [
					'operating SV=Greece',
					'licensed S52=Slovenia'
				])
			],
			// Both parts look like callsigns, the shorter one is the location
			[
				'K1ABC/VP2E',
				expected('[prefix:K1][plain:ABC]/[location:VP2E]', [
					'operating VP2E=Anguilla',
					'licensed K1=United States'
				])
			],
			[
				'S52KJ/VK9X/P',
				expected(
					'[prefix:S52][plain:KJ]/[location:VK9X]/[modifier:P]',
					['operating VK9X=Christmas Island', 'licensed S52=Slovenia'],
					{ modifiers: ['P'] }
				)
			]
		])('%s', (callsign, result) => {
			expect(summarize(callsign)).toEqual(result);
		});
	});

	describe('maritime and aeronautical mobile', () => {
		test.each([
			[
				'S52KJ/MM',
				expected('[prefix:S52][plain:KJ]/[modifier:MM]', ['licensed S52=Slovenia'], {
					noDxcc: 'MM'
				})
			],
			[
				'S52KJ/AM',
				expected('[prefix:S52][plain:KJ]/[modifier:AM]', ['licensed S52=Slovenia'], {
					noDxcc: 'AM'
				})
			]
		])('%s', (callsign, result) => {
			expect(summarize(callsign)).toEqual(result);
		});
	});

	describe('exceptions', () => {
		test.each([
			['SV2RSG/A', expected('[exact:SV2RSG/A]', ['exact SV2RSG/A=Mount Athos'])],
			[
				'SV2RSG/A/P',
				expected('[exact:SV2RSG/A]/[modifier:P]', ['exact SV2RSG/A=Mount Athos'], {
					modifiers: ['P']
				})
			],
			['SV2RSG', expected('[prefix:SV2][plain:RSG]', ['entity SV2=Greece'])],
			['TO5M', expected('[exact:TO5M]', ['exact TO5M=St. Martin'])],
			[
				'TO5M/P',
				expected('[exact:TO5M]/[modifier:P]', ['exact TO5M=St. Martin'], { modifiers: ['P'] })
			],
			[
				'4U1UN/P',
				expected('[exact:4U1UN]/[modifier:P]', ['exact 4U1UN=United Nations HQ'], {
					modifiers: ['P']
				})
			],
			// Exceptions only match the exact callsign
			['TO5MX', expected('[prefix:TO5][plain:MX]', ['entity TO5=France'])]
		])('%s', (callsign, result) => {
			expect(summarize(callsign)).toEqual(result);
		});
	});

	describe('incomplete input', () => {
		test.each([
			['', expected('', [])],
			['S5', expected('[prefix:S5]', ['partial S5=Slovenia'])],
			['S52', expected('[prefix:S52]', ['partial S52=Slovenia'])],
			['SV/', expected('[prefix:SV][plain:/]', ['partial SV=Greece'])],
			['1', expected('[plain:1]', [])]
		])('%s', (callsign, result) => {
			expect(summarize(callsign)).toEqual(result);
		});

		test('trailing slash keeps the result', () => {
			const withSlash = summarize('SV/S52KJ/');
			const withoutSlash = summarize('SV/S52KJ');
			expect(withSlash.segments).toBe('[location:SV]/[prefix:S52][plain:KJ]/');
			expect({ ...withSlash, segments: '' }).toEqual({ ...withoutSlash, segments: '' });
		});
	});

	test.each([
		'S52KJ',
		'sv/s52kj/p',
		'VP2E/K1ABC',
		'4U1UN',
		'SV2RSG/A/P',
		'SV2RSG//A',
		'XX7KJ/QRP',
		'//S5//',
		'S52KJ/',
		'/',
		'QQ/S52KJ/MM'
	])('segments rebuild the callsign: %s', (callsign) => {
		const text = decodeCallsign(callsign)
			.segments.map((s) => s.text)
			.join('');
		expect(text).toBe(callsign.toUpperCase());
	});
});

describe('getSecondarySuffixDescription', () => {
	test.each([
		['M', 'Mobile'],
		['AM', 'Aeronautical mobile'],
		['MM', 'Maritime mobile'],
		['QRP', 'Low power'],
		['P', 'Portable'],
		['A', 'Alternative location'],
		['B', 'Beacon'],
		['LH', 'Lighthouse'],
		['XYZ', 'Alternative location']
	])('Suffix %s', (suffix, description) => {
		expect(getSecondarySuffixDescription(suffix)).toBe(description);
	});
});
