import { describe, expect, test } from 'vitest';
import {
	continentName,
	formatLatitude,
	formatLongitude,
	formatTimeAtOffset,
	formatUtcOffset
} from './dxcc-format';

describe('formatUtcOffset', () => {
	test.each([
		[1, 'UTC+01:00'],
		[-5, 'UTC−05:00'],
		[5.5, 'UTC+05:30'],
		[5.75, 'UTC+05:45'],
		[-9.5, 'UTC−09:30'],
		[12.75, 'UTC+12:45'],
		[0, 'UTC+00:00']
	])('%d -> %s', (offset, expected) => {
		expect(formatUtcOffset(offset)).toBe(expected);
	});
});

describe('formatTimeAtOffset', () => {
	const noon = Date.UTC(2024, 5, 19, 12, 0);

	test.each([
		[0, '12:00'],
		[1, '13:00'],
		[-5, '07:00'],
		[5.5, '17:30'],
		[12.75, '00:45']
	])('%d -> %s', (offset, expected) => {
		expect(formatTimeAtOffset(offset, noon)).toBe(expected);
	});
});

describe('coordinates', () => {
	test('latitude', () => {
		expect(formatLatitude(46)).toBe('46°N');
		expect(formatLatitude(-23.7)).toBe('23.7°S');
		expect(formatLatitude(0)).toBe('0°N');
	});

	test('longitude', () => {
		expect(formatLongitude(14)).toBe('14°E');
		expect(formatLongitude(-91.87)).toBe('91.87°W');
		expect(formatLongitude(12.4321)).toBe('12.43°E');
	});
});

describe('continentName', () => {
	test('known', () => {
		expect(continentName('EU')).toBe('Europe');
		expect(continentName('na')).toBe('North America');
	});

	test('unknown', () => {
		expect(continentName('XX')).toBe('XX');
		expect(continentName(undefined)).toBe(undefined);
	});
});
