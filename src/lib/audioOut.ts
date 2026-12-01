/* ------------------------------------------------------------------
 * Lecteur audio partagé (iPhone) : la voix d'Emma l'enregistre quand son
 * module est chargé, les effets sonores le réutilisent. Ce petit relais
 * évite d'embarquer le moteur de voix dans le premier écran.
 * ------------------------------------------------------------------ */

let getter: (() => AudioContext | null) | null = null;

export function registerSharedOutput(fn: () => AudioContext | null) {
  getter = fn;
}

/** Lecteur de la voix, ou null si le moteur de voix n'est pas encore chargé. */
export function sharedOutput(): AudioContext | null {
  return getter?.() ?? null;
}
