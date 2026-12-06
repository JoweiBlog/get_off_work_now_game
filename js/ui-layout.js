export const PLAYER_HEARTS = 5;
export const LIFT_DURATION = 1.45;
export const LIFT_EXIT_DURATION = 1.05;
// Keep these local test rewards hidden until real ads are wired up.
export const showAdTestButtons = false;
export const failureButtons = [
  { id: 'retryChapter', offset: -17 },
  ...(showAdTestButtons ? [{ id: 'retryFloor', offset: 13 }] : []),
  { id: 'exit', offset: showAdTestButtons ? 43 : 13 },
];
export const pauseActions = [
  { label: '继续游戏', offset: -20 },
  { label: '设置', offset: 8 },
  { label: '退出本局', offset: 36 },
];
export function demoLayout(height, safeTop) {
  const top = Math.max(safeTop + 22, (height - 292) / 2);
  return { top, tabs: top + 33, list: top + 65, controls: top + 232, buttons: top + 261 };
}
export function liftLayout(height) {
  const mid = height / 2;
  const top = Math.max(49, mid - 115);
  return { top, listTop: top + 24, listEnd: height - 28,
    actionsY: mid + 27, adY: mid - 38, exitOffset: showAdTestButtons ? 48 : 24 };
}
export const weaponSlots = [165, 128].map(x => ({ x, offset: 28, r: 16 }));
export const armoryRow = 46;
export const adCardWidth = 48;
