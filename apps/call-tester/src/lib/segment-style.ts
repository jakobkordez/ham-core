import type { SegmentKind } from './callsign';

/** Text color for each part of a callsign, shared by the input, legend and result cards */
export const segmentTextClass: Record<SegmentKind, string> = {
	exact: 'text-amber-300',
	location: 'text-violet-300',
	prefix: 'text-cyan-300',
	modifier: 'text-emerald-300',
	separator: 'text-zinc-600',
	plain: 'text-zinc-100'
};

export const segmentDotClass: Record<SegmentKind, string> = {
	exact: 'bg-amber-300',
	location: 'bg-violet-300',
	prefix: 'bg-cyan-300',
	modifier: 'bg-emerald-300',
	separator: 'bg-zinc-600',
	plain: 'bg-zinc-100'
};

export const segmentBadgeClass: Record<SegmentKind, string> = {
	exact: 'bg-amber-300/10 text-amber-200 ring-amber-300/25',
	location: 'bg-violet-300/10 text-violet-200 ring-violet-300/25',
	prefix: 'bg-cyan-300/10 text-cyan-200 ring-cyan-300/25',
	modifier: 'bg-emerald-300/10 text-emerald-200 ring-emerald-300/25',
	separator: 'bg-zinc-600/10 text-zinc-300 ring-zinc-600/25',
	plain: 'bg-zinc-100/10 text-zinc-100 ring-zinc-100/25'
};
