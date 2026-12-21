export const ROBOT_CATEGORIES = [
  "arm",
  "humanoid",
  "biped",
  "quadruped",
  "hand",
  "mobile",
  "rover",
  "drone",
  "other",
] as const;
export type RobotCategory = (typeof ROBOT_CATEGORIES)[number];
