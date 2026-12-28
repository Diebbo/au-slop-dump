import DEGREES_RAW from '../config/degrees.json' with { type: 'json' };
import TEACHINGS_RAW from '../config/teachings.json' with { type: 'json' };

// Same file format as cartabinaria/config, so tooling written for it keeps working.
export type Teaching = { name: string; url: string; website?: string; chat?: string };
export type DegreeTeaching = { name: string; year?: number; mandatory: boolean };
export type Degree = { id: string; name: string; icon: string; teachings: DegreeTeaching[] };

export const DEGREES: Degree[] = DEGREES_RAW;
export const TEACHINGS = new Map<string, Teaching>(
	(TEACHINGS_RAW as Teaching[]).map((t) => [t.url, t])
);

export const courseName = (url: string) => TEACHINGS.get(url)?.name ?? url;

export const degreeCourses = (id: string | null) =>
	DEGREES.find((d) => d.id === id)?.teachings.map((t) => t.name) ?? [];
