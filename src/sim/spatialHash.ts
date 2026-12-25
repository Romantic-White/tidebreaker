export const GRID_SHIFT = 7; // 128 columns
export const GRID_SIZE = 1 << GRID_SHIFT; // 128
export const GRID_MASK = GRID_SIZE - 1;
export const GRID_CELLS = GRID_SIZE * GRID_SIZE; // 16384
export const GRID_CELL_SIZE = 44;
export const GRID_INV_CELL = 1 / GRID_CELL_SIZE;
export const GRID_HALF_EXTENT = (GRID_SIZE * GRID_CELL_SIZE) * 0.5; // 2816
export const GRID_ORIGIN = -GRID_HALF_EXTENT;

/**
 * Fixed-capacity Uniform Spatial Hash Grid backed solely by Int32Arrays.
 * Zero object allocations during rebuild or queries.
 */
export class SpatialHashGrid {
  readonly head: Int32Array;
  readonly next: Int32Array;
  readonly cellOf: Int32Array;

  constructor(maxEntities: number) {
    this.head = new Int32Array(GRID_CELLS);
    this.next = new Int32Array(maxEntities);
    this.cellOf = new Int32Array(maxEntities);
    this.head.fill(-1);
  }

  clear(): void {
    this.head.fill(-1);
  }

  cellX(x: number): number {
    let cx = ((x - GRID_ORIGIN) * GRID_INV_CELL) | 0;
    if (cx < 0) cx = 0;
    else if (cx > GRID_MASK) cx = GRID_MASK;
    return cx;
  }

  cellY(y: number): number {
    let cy = ((y - GRID_ORIGIN) * GRID_INV_CELL) | 0;
    if (cy < 0) cy = 0;
    else if (cy > GRID_MASK) cy = GRID_MASK;
    return cy;
  }

  insert(index: number, x: number, y: number): void {
    const cx = this.cellX(x);
    const cy = this.cellY(y);
    const cell = (cy << GRID_SHIFT) | cx;
    this.cellOf[index] = cell;
    this.next[index] = this.head[cell];
    this.head[cell] = index;
  }
}
