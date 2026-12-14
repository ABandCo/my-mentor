// JS side of the app's own Android module (modules/mm-native). Every function is safe to call anywhere: on web, in tests,
// on iOS or in an older APK without the module, `available` is false and each call returns a harmless default.
// What the native side does (Android only):
//  - automatic app minutes from Android "Usage access" (the person turns it on in Settings);
//  - the opt-in "pause before Instagram" screen: an accessibility service that learns only WHICH app came to the front
//    (Instagram / YouTube / Facebook), never what is on the screen;
//  - two home-screen widgets fed by updateWidgets().
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { WidgetPayload } from '../widget-payload';

export const PKG = {
  instagram: 'com.instagram.android',
  youtube: 'com.google.android.youtube',
  facebook: 'com.facebook.katana',
  whatsapp: 'com.whatsapp',
} as const;
export type Pkg = (typeof PKG)[keyof typeof PKG];
/** Apps the pause screen can be switched on for (the service is limited to these three). */
export const PAUSABLE: Pkg[] = [PKG.instagram, PKG.youtube, PKG.facebook];

export type PauseConfig = { enabled: boolean; packages: string[]; seconds: number; graceMin: number; hourlyValue: number; message?: string };
export type PauseLogEntry = { at: number; pkg: string; outcome: 'went_back' | 'opened' };
export const DEFAULT_PAUSE: PauseConfig = { enabled: false, packages: [PKG.instagram], seconds: 10, graceMin: 10, hourlyValue: 0 };

type Native = {
  hasUsageAccess(): boolean;
  openUsageAccessSettings(): boolean;
  getUsageMinutesJson(packages: string[], startMs: number, endMs: number): Promise<string>;
  isPauseServiceEnabled(): boolean;
  openAccessibilitySettings(): boolean;
  openAppDetails(): boolean;
  setPauseConfigJson(json: string): string;
  getPauseConfigJson(): string;
  getPauseLogJson(sinceMs: number): string;
  updateWidgets(json: string): boolean;
};

const native: Native | null = (() => {
  if (Platform.OS !== 'android') return null;
  try {
    return requireOptionalNativeModule<Native>('MmNative');
  } catch {
    return null;
  }
})();

/** True only in an Android build that contains the module. */
export const available = !!native;

function safe<T>(fn: () => T, fallback: T): T {
  if (!native) return fallback;
  try {
    return fn();
  } catch {
    return fallback;
  }
}
function parse<T>(json: string | null | undefined, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

// ---------- Usage access (automatic minutes) ----------
export const hasUsageAccess = (): boolean => safe(() => native!.hasUsageAccess(), false);
export const openUsageAccessSettings = (): boolean => safe(() => native!.openUsageAccessSettings(), false);
/** Whole foreground minutes per package between startMs and endMs. Every asked package is in the result (0 when unknown). */
export async function getUsageMinutes(packages: string[], startMs: number, endMs: number): Promise<Record<string, number>> {
  const zero = Object.fromEntries(packages.map((p) => [p, 0])) as Record<string, number>;
  if (!native || !packages.length) return zero;
  try {
    const raw = parse<Record<string, unknown>>(await native.getUsageMinutesJson(packages, startMs, endMs), {});
    for (const p of packages) {
      const m = Number(raw[p]);
      zero[p] = Number.isFinite(m) && m >= 0 ? Math.round(m) : 0;
    }
    return zero;
  } catch {
    return zero;
  }
}

// ---------- Pause before apps ----------
export const isPauseServiceEnabled = (): boolean => safe(() => native!.isPauseServiceEnabled(), false);
export const openAccessibilitySettings = (): boolean => safe(() => native!.openAccessibilitySettings(), false);
/** App info for My Mentor (where Android 13+ shows ⋮ → "Allow restricted settings" for sideloaded apps). */
export const openAppDetails = (): boolean => safe(() => native!.openAppDetails(), false);
export function getPauseConfig(): PauseConfig {
  return safe(() => ({ ...DEFAULT_PAUSE, ...parse<Partial<PauseConfig>>(native!.getPauseConfigJson(), {}) }), DEFAULT_PAUSE);
}
/** Saves the pause settings on the phone and returns what was stored (the native side clamps the numbers). */
export function setPauseConfig(cfg: Partial<PauseConfig>): PauseConfig {
  const next = { ...getPauseConfig(), ...cfg };
  return safe(() => ({ ...DEFAULT_PAUSE, ...parse<Partial<PauseConfig>>(native!.setPauseConfigJson(JSON.stringify(next)), {}) }), next);
}
export function getPauseLog(sinceMs: number): PauseLogEntry[] {
  const arr = safe(() => parse<unknown[]>(native!.getPauseLogJson(sinceMs), []), [] as unknown[]);
  return (Array.isArray(arr) ? arr : []).filter(
    (e): e is PauseLogEntry => !!e && typeof (e as PauseLogEntry).at === 'number' && typeof (e as PauseLogEntry).pkg === 'string' && ((e as PauseLogEntry).outcome === 'went_back' || (e as PauseLogEntry).outcome === 'opened'),
  );
}

// ---------- Home-screen widgets ----------
/** Push the latest data to both widgets (build it with buildWidgetPayload). Returns false when there is no native module. */
export const updateWidgets = (payload: WidgetPayload | string): boolean =>
  safe(() => native!.updateWidgets(typeof payload === 'string' ? payload : JSON.stringify(payload)), false);

export const mmNative = {
  available,
  hasUsageAccess,
  openUsageAccessSettings,
  getUsageMinutes,
  isPauseServiceEnabled,
  openAccessibilitySettings,
  openAppDetails,
  getPauseConfig,
  setPauseConfig,
  getPauseLog,
  updateWidgets,
};
