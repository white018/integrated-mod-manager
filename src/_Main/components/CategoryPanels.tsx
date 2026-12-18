import { Input } from "@/components/ui/input";
import { LocalCategory, normalizeCategoryName, useLocalCategories } from "@/hooks/use-local-categories";
import { UNCATEGORIZED } from "@/utils/consts";
import { CATEGORY, CATEGORY_PANEL_OPEN, TEXT_DATA } from "@/utils/vars";
import { Atom, useAtomValue, useSetAtom } from "jotai";
import { FileQuestionIcon, GroupIcon, SearchIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export function CategoryIcon({ cat, className = "" }: { cat: { _sName: string; _sIconUrl: string }; className?: string }) {
	if (cat._sName == "All") return <GroupIcon className={"aspect-square pointer-events-none " + className} />;
	if (cat._sName == UNCATEGORIZED) return <FileQuestionIcon className={"aspect-square pointer-events-none " + className} />;
	return (
		<img
			className={"aspect-square object-cover rounded-full pointer-events-none " + className}
			onError={(e) => {
				e.currentTarget.src = "/who.jpg";
			}}
			src={cat._sIconUrl || "err"}
		/>
	);
}

export function categoryLabel(name: string, textData: typeof TEXT_DATA extends Atom<infer T> ? T : never) {
	if (name == "All") return textData.All;
	if (name == UNCATEGORIZED) return textData._Main._components._BottomBar.Uncategorized;
	return name;
}

function CategoryPanels() {
	const textData = useAtomValue(TEXT_DATA);
	const setCategory = useSetAtom(CATEGORY);
	const setPanelOpen = useSetAtom(CATEGORY_PANEL_OPEN);
	const local = useLocalCategories();
	const [query, setQuery] = useState("");
	// highlighted panel while focus stays in the search input; -1 = none (Enter opens the first one)
	const [active, setActive] = useState(-1);
	const inputRef = useRef<HTMLInputElement | null>(null);
	const gridRef = useRef<HTMLDivElement | null>(null);
	const panels = useMemo(() => {
		const q = normalizeCategoryName(query);
		if (!q) return [...local.special, ...local.nonEmpty];
		const matches = local.all.filter((cat) => normalizeCategoryName(cat._sName).includes(q));
		return [...matches.filter((cat) => cat.total > 0), ...matches.filter((cat) => cat.total == 0)];
	}, [local, query]);

	function open(cat: LocalCategory) {
		setCategory(cat._sName == "All" ? new Set() : new Set([cat._sName]));
		setPanelOpen(false);
	}
	useEffect(() => {
		setActive(-1);
	}, [query]);
	useEffect(() => {
		if (active < 0) return;
		gridRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
	}, [active]);
	function columnCount() {
		if (!gridRef.current) return 1;
		return getComputedStyle(gridRef.current).gridTemplateColumns.split(" ").length || 1;
	}

	return (
		<div
			className="flex flex-col items-center w-full h-full gap-4 py-4 overflow-x-hidden overflow-y-auto"
			style={{ scrollbarGutter: "stable both-edges" }}
		>
			<div className="bg-sidebar button-like w-full flex items-center h-10 px-3 border rounded-lg">
				<SearchIcon className="text-muted-foreground flex-shrink-0 w-4 h-4 mr-2" />
				<Input
					ref={inputRef}
					autoFocus
					value={query}
					placeholder={textData._Main._MainLocal.SearchCategory}
					className="text-foreground placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0 flex-1 h-8 bg-transparent border-0"
					onChange={(e) => setQuery(e.target.value)}
					onKeyDown={(e) => {
						// keep the global handler in TopBar from stealing keys typed here
						e.stopPropagation();
						if (e.key == "Enter" && panels.length > 0) open(panels[Math.max(active, 0)]);
						else if (e.key == "Escape") setQuery("");
						else {
							// Left/Right only move the highlight once one is shown, so the caret still works while typing
							const cols = columnCount();
							const steps: Record<string, number> = { ArrowDown: cols, ArrowUp: -cols };
							if (active >= 0) Object.assign(steps, { ArrowLeft: -1, ArrowRight: 1 });
							const step = steps[e.key];
							if (step === undefined) return;
							e.preventDefault();
							const next = active < 0 ? (step > 0 ? 0 : -1) : active + step;
							setActive(next < 0 ? -1 : Math.min(next, panels.length - 1));
						}
					}}
				/>
			</div>
			<div
				ref={gridRef}
				className="grid w-full justify-center gap-3 px-2"
				style={{ gridTemplateColumns: "repeat(auto-fill, 7.5rem)" }}
				onKeyDown={(e) => {
					if (e.key.length == 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
						// typing on a panel goes to the category search, not the mod search
						e.stopPropagation();
						inputRef.current?.focus();
					}
				}}
			>
				{panels.map((cat, index) => (
					<button
						key={cat._sName}
						data-index={index}
						onClick={() => open(cat)}
						className={
							"hover:bg-accent/10 focus-visible:bg-accent/10 focus-visible:border-accent text-accent flex flex-col items-center w-30 gap-1 p-2 duration-200 border rounded-lg outline-none " +
							(index == active ? "bg-accent/10 border-accent" : "border-transparent")
						}
						style={cat.total == 0 ? { opacity: 0.5, filter: "grayscale(1)" } : {}}
					>
						<CategoryIcon cat={cat} className="w-14 h-14" />
						<span className="w-full text-sm text-center truncate">
							{categoryLabel(cat._sName, textData)}
						</span>
						<span className="text-muted-foreground text-xs">
							{cat.total == 0 ? "0" : `${cat.enabled}/${cat.total}`}
						</span>
					</button>
				))}
			</div>
		</div>
	);
}

export default CategoryPanels;
