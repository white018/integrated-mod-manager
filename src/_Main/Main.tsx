import { AnimatePresence, motion } from "motion/react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { CATEGORY, CATEGORY_PANEL_OPEN, CONFLICTS_OPEN, MOD_LIST, ONLINE, SEARCH, SETTINGS, TEXT_DATA } from "@/utils/vars";
import MainLocal from "./MainLocal";
import MainOnline from "./MainOnline";
import BottomBar from "./components/BottomBar";
import CategoryPanels, { categoryLabel } from "./components/CategoryPanels";
import TopBar from "./components/TopBar";
import { ONLINE_TRANSITION } from "@/utils/consts";
import { useEffect, useMemo, useRef, useState } from "react";
import { DownloadIcon } from "lucide-react";
import { useFileDropZone } from "@/hooks/use-file-drop-zone";
import { installFromArchives, refreshModList, resolveInstallCategory } from "@/utils/filesys";
import { addToast } from "@/_Toaster/ToastProvider";
import { Dialog } from "@/components/ui/dialog";
import ModConflicts from "@/_Main/components/ModConflicts";

const ARCHIVE_RE = /\.(zip|7z|rar)$/i;

function Main() {
	const online = useAtomValue(ONLINE);
	const [debouncedOnline, setDebouncedOnline] = useState(online);
	const [conflictsOpen, setConflictsOpen] = useAtom(CONFLICTS_OPEN)
	const panelView = useAtomValue(SETTINGS).global.local.categoryView == 1;
	const [panelOpen, setPanelOpen] = useAtom(CATEGORY_PANEL_OPEN);
	const [category, setCategory] = useAtom(CATEGORY);
	const textData = useAtomValue(TEXT_DATA);
	const setModList = useSetAtom(MOD_LIST);
	const dropRef = useRef<HTMLDivElement | null>(null);
	const installCategory = useMemo(() => resolveInstallCategory(), [category, panelOpen, panelView]);
	const dragging = useFileDropZone(
		dropRef,
		(paths) => {
			const archives = paths.filter((p) => ARCHIVE_RE.test(p));
			if (archives.length < paths.length)
				addToast({
					type: "warning",
					message: textData._Toasts.SkippedNonArchive.replace("<count/>", (paths.length - archives.length).toString()),
				});
			if (archives.length == 0) return;
			installFromArchives(archives, resolveInstallCategory()).then(async () => {
				setModList(await refreshModList());
			});
		},
		!online
	);
	const search = useAtomValue(SEARCH);
	// a mod search typed on the category panels shows its results in All
	useEffect(() => {
		if (search && panelView && panelOpen) {
			setCategory(new Set());
			setPanelOpen(false);
		}
	}, [search]);
	useEffect(() => {
		const handler = setTimeout(() => {
			setDebouncedOnline(online);
		}, 600);

		return () => {
			clearTimeout(handler);
		};
	}, [online]);
	return (
		<div className="border border-t-0 flex flex-col w-full h-full overflow-hidden duration-200 mt-8 pb-8"
		>
			<TopBar />
			<div ref={dropRef} className="relative flex w-full h-full px-2 overflow-hidden">
				{dragging && (
					<div className="absolute inset-2 z-300 flex items-center justify-center gap-2 text-accent border-2 border-dashed border-accent rounded-lg bg-background/70 pointer-events-none">
						<DownloadIcon className="w-6 h-6" />
						{textData._Main._MainLocal.DropToInstall.replace("<category/>", categoryLabel(installCategory, textData))}
					</div>
				)}
				<AnimatePresence mode="popLayout" initial={false}>
					<motion.div
						{...ONLINE_TRANSITION(online)}
						key={online == debouncedOnline ? (online ? "online" : "local") : "transitioning"}
						className=" flex flex-col items-center h-full min-w-full overflow-y-hidden delay-200"
					>
						{online == debouncedOnline ? (
							online ? (
								<MainOnline />
							) : panelView && panelOpen ? (
								<CategoryPanels />
							) : (
								<MainLocal />
							)
						) : (
							<></>
						)}
					</motion.div>
				</AnimatePresence>
			</div>
			<Dialog open={conflictsOpen} onOpenChange={setConflictsOpen}>
				<ModConflicts/>
			</Dialog>
			{(online || !panelView) && <BottomBar />}
		</div>
	);
}

export default Main;
