import { error } from "@/lib/logger";
import { toInternal } from "@/utils/pathsep";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { RefObject, useEffect, useRef, useState } from "react";

// With dragDropEnabled, the OS file drop goes to Tauri instead of HTML5 drag events,
// so one webview listener routes each drag to the registered zone under the cursor.
interface DropZone {
	ref: RefObject<HTMLElement | null>;
	enabled: () => boolean;
	onDrop: (paths: string[]) => void;
	setOver: (over: boolean) => void;
}

const zones = new Set<DropZone>();
let hovered: DropZone | null = null;
let listening = false;

function zoneAt(position: { x: number; y: number }) {
	// event positions are physical pixels
	const x = position.x / window.devicePixelRatio;
	const y = position.y / window.devicePixelRatio;
	const target = document.elementFromPoint(x, y);
	if (!target) return null;
	let found: DropZone | null = null;
	for (const zone of zones) {
		const el = zone.ref.current;
		if (!el || !zone.enabled() || !el.contains(target)) continue;
		// prefer the innermost zone
		if (!found || found.ref.current?.contains(el)) found = zone;
	}
	return found;
}

function setHovered(zone: DropZone | null) {
	if (zone === hovered) return;
	hovered?.setOver(false);
	hovered = zone;
	hovered?.setOver(true);
}

function listen() {
	if (listening) return;
	listening = true;
	getCurrentWebview()
		.onDragDropEvent(({ payload }) => {
			switch (payload.type) {
				case "enter":
				case "over":
					setHovered(zoneAt(payload.position));
					break;
				case "drop": {
					const zone = zoneAt(payload.position);
					setHovered(null);
					zone?.onDrop(payload.paths.map((p) => toInternal(p)));
					break;
				}
				case "leave":
					setHovered(null);
					break;
			}
		})
		.catch((err) => {
			listening = false;
			error("[IMM] Failed to listen for file drops:", err);
		});
}

// Registers `ref` as a target for files dropped from the OS. Returns whether files are being dragged over it.
export function useFileDropZone(
	ref: RefObject<HTMLElement | null>,
	onDrop: (paths: string[]) => void,
	enabled = true
) {
	const [over, setOver] = useState(false);
	const latest = useRef({ onDrop, enabled });
	latest.current = { onDrop, enabled };
	useEffect(() => {
		listen();
		const zone: DropZone = {
			ref,
			enabled: () => latest.current.enabled,
			onDrop: (paths) => latest.current.onDrop(paths),
			setOver,
		};
		zones.add(zone);
		return () => {
			zones.delete(zone);
			if (hovered === zone) hovered = null;
		};
	}, [ref]);
	return over && enabled;
}
