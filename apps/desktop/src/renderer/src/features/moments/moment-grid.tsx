import { useVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useEffect, useRef, useState } from "react";
import { MomentPlayer } from "@/features/player/moment-player";
import { MomentTile } from "./moment-tile";
import { useGridSize } from "./use-grid-size";
import { useMomentDetails, type FoundMoments } from "./use-moments";

const ROWS_AHEAD = 3;

/** All found moments, from the first one. Only those near the screen exist as elements. */
export const MomentGrid = ({ found: { ids, reasons, said } }: { found: FoundMoments }) => {
  const grid = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number>();
  const findScroller = useCallback(
    () => grid.current?.closest<HTMLElement>("[data-slot=sidebar-inset]") ?? null,
    [],
  );
  useEffect(() => {
    findScroller()?.scrollTo({ top: 0 });
  }, [findScroller]);
  const { columns, offset, rowHeight } = useGridSize(grid, findScroller);

  // eslint-disable-next-line react-hooks/incompatible-library -- only matters with the React Compiler
  const rows = useVirtualizer({
    count: Math.ceil(ids.length / columns),
    estimateSize: () => rowHeight,
    getScrollElement: findScroller,
    overscan: ROWS_AHEAD,
    scrollMargin: offset,
  });
  useEffect(() => {
    rows.measure();
  }, [rowHeight, rows]);

  const visible = rows.getVirtualItems();
  const first = (visible[0]?.index ?? 0) * columns;
  const last = ((visible.at(-1)?.index ?? 0) + 1) * columns - 1;
  const { details, refresh } = useMomentDetails(
    ids,
    Math.min(first, open ?? first),
    Math.max(last, open ?? last),
  );

  const openId = open === undefined ? undefined : ids[open];

  const show = (index: number): void => {
    setOpen(index);
    rows.scrollToIndex(Math.floor(index / columns));
  };

  return (
    <div className="relative" ref={grid} style={{ height: rows.getTotalSize() }}>
      {visible.map(({ index, key, start }) => (
        <div
          className="absolute inset-x-0 top-0 grid gap-3"
          key={key}
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            transform: `translateY(${start - offset}px)`,
          }}
        >
          {ids.slice(index * columns, (index + 1) * columns).map((id, column) => (
            <MomentTile
              key={id}
              moment={details.get(id)}
              onChange={refresh}
              onOpen={() => {
                show(index * columns + column);
              }}
              reasons={reasons.get(id)}
              said={said.get(id)?.text}
            />
          ))}
        </div>
      ))}
      <MomentPlayer
        moment={openId && details.get(openId)}
        onChange={refresh}
        onClose={() => {
          setOpen(undefined);
        }}
        onNext={
          open !== undefined && open + 1 < ids.length
            ? () => {
                show(open + 1);
              }
            : undefined
        }
        onPrevious={
          open
            ? () => {
                show(open - 1);
              }
            : undefined
        }
        reasons={openId && reasons.get(openId)}
        saidAt={openId ? said.get(openId)?.at : undefined}
      />
    </div>
  );
};
