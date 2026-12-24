import { useLayoutEffect, useState, type RefObject } from "react";

const TILE_WIDTH = 220;
const GAP = 12;
/** The name below the picture. */
const CAPTION = 22;
const PICTURE_SHAPE = 9 / 16;

export interface GridSize {
  columns: number;
  /** Where the grid begins inside the part of the page that scrolls. */
  offset: number;
  rowHeight: number;
}

/** Follows the width of the grid, so that the rows always fill it. */
export const useGridSize = (
  grid: RefObject<HTMLDivElement | null>,
  scroller: () => HTMLElement | null,
): GridSize => {
  const [size, setSize] = useState<GridSize>({ columns: 4, offset: 0, rowHeight: 180 });

  useLayoutEffect(() => {
    const element = grid.current;
    if (!element) {
      return undefined;
    }
    const measure = (): void => {
      const { top, width } = element.getBoundingClientRect();
      const page = scroller();
      const columns = Math.max(Math.floor((width + GAP) / (TILE_WIDTH + GAP)), 2);
      const tileWidth = (width - GAP * (columns - 1)) / columns;
      setSize({
        columns,
        offset: page ? top - page.getBoundingClientRect().top + page.scrollTop : 0,
        rowHeight: tileWidth * PICTURE_SHAPE + CAPTION + GAP,
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [grid, scroller]);

  return size;
};
