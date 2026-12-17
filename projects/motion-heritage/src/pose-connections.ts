export const POSE_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 3], [0, 2], [2, 4],
  [5, 6], [5, 7], [7, 9], [6, 8], [8, 10],
  [5, 11], [6, 12], [11, 12],
  [11, 13], [13, 15], [12, 14], [14, 16],
]

export const MAJOR_JOINTS = new Set([0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
