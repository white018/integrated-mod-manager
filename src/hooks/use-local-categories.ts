import { UNCATEGORIZED } from "@/utils/consts";
import { CATEGORIES, MOD_LIST } from "@/utils/vars";
import { useAtomValue } from "jotai";
import { useMemo } from "react";

export interface LocalCategory {
	_sName: string;
	_sIconUrl: string;
	_special?: boolean;
	total: number;
	enabled: number;
}

export function normalizeCategoryName(name: string) {
	return name.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

// Categories of the local mod list with per-category mod counts, in CATEGORIES order.
// `special` holds All (always) and Uncategorized (only when it has mods).
export function useLocalCategories() {
	const categories = useAtomValue(CATEGORIES);
	const modList = useAtomValue(MOD_LIST);
	return useMemo(() => {
		const counts: Record<string, { total: number; enabled: number }> = {};
		let enabledCount = 0;
		modList.forEach((mod) => {
			const count = (counts[mod.parent] ||= { total: 0, enabled: 0 });
			count.total++;
			if (mod.enabled) {
				count.enabled++;
				enabledCount++;
			}
		});
		const special: LocalCategory[] = [
			{ _sName: "All", _sIconUrl: "/icons/all.png", _special: true, total: modList.length, enabled: enabledCount },
			...(counts[UNCATEGORIZED]
				? [{ _sName: UNCATEGORIZED, _sIconUrl: "/icons/uncategorized.png", _special: true, ...counts[UNCATEGORIZED] }]
				: []),
		];
		const all: LocalCategory[] = categories.map((cat) => ({
			_sName: cat._sName,
			_sIconUrl: cat._sIconUrl,
			...(counts[cat._sName] || { total: 0, enabled: 0 }),
		}));
		return { special, all, nonEmpty: all.filter((cat) => cat.total > 0) };
	}, [categories, modList]);
}
