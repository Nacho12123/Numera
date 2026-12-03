/** Los 9 dibujos de la clave de los estudiantes (posiciones 0 a 8). */
export const PIN_ICONS = ['🍎', '⭐', '🚀', '🎈', '🐟', '🌙', '🍌', '⚽', '🌈'] as const;

/** Íconos de perfil para que cada niño reconozca su nombre. */
export const AVATARS = ['🦊', '🐼', '🐸', '🐯', '🐨', '🐵', '🦁', '🐰', '🐧'] as const;

export const pinToIcons = (pin: string) => pin.split('-').map((n) => PIN_ICONS[Number(n)] ?? '?');
