import { useState } from "react";
import { formatNumber } from "@/lib/format";
import { Button } from "@packages/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@packages/ui/components/table";
import { describeCamera, describeDays, type Camera } from "./camera";
import { ClockDialog } from "./clock-dialog";

const CameraRow = ({ camera }: { camera: Camera }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <TableRow>
      <TableCell className="max-w-80 whitespace-normal">
        <bdi>{describeCamera(camera)}</bdi>
      </TableCell>
      <TableCell className="text-end tabular-nums">{formatNumber(camera.files)}</TableCell>
      <TableCell className="whitespace-normal">
        {describeDays(camera.first, camera.last)}
        {camera.difference === null ? null : (
          <span className="text-muted-foreground"> (corrected)</span>
        )}
        {camera.isSuspect ? (
          <p className="text-sm text-destructive">
            Far from the dates of the other cameras. Its clock may be wrong.
          </p>
        ) : null}
      </TableCell>
      <TableCell className="text-end">
        {camera.first ? (
          <Button
            aria-label={`Correct the clock of ${describeCamera(camera)}`}
            onClick={() => {
              setIsOpen(true);
            }}
            size="sm"
            variant={camera.isSuspect ? "outline" : "ghost"}
          >
            Correct the clock
          </Button>
        ) : null}
        {isOpen ? (
          <ClockDialog
            camera={camera}
            onClose={() => {
              setIsOpen(false);
            }}
          />
        ) : null}
      </TableCell>
    </TableRow>
  );
};

export const CameraTable = ({ cameras }: { cameras: readonly Camera[] }) => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Camera</TableHead>
        <TableHead className="text-end">Files</TableHead>
        <TableHead>Taken</TableHead>
        <TableHead />
      </TableRow>
    </TableHeader>
    <TableBody>
      {cameras.map((camera) => (
        <CameraRow camera={camera} key={camera.camera} />
      ))}
    </TableBody>
  </Table>
);
