// Feature-flags (SPEC.md afsnit 4). Et flag, der er false, skjuler hele funktionen.
export const FLAGS = {
  kitchenView: true, // T1-1
  printExport: true, // T1-2
  scaling: true, // T1-3
  notifications: false, // T2-1
} as const;
