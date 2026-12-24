import { Link } from "@tanstack/react-router";
import { FolderColor } from "@/features/color/folder-color";
import { formatLength, formatNumber } from "@/lib/format";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@packages/ui/components/table";
import type { FolderSummary } from "./source-summary";

interface FolderTableProps {
  folders: readonly FolderSummary[];
}

const NOTHING = "–";
const numberOrNothing = (value: number): string => (value === 0 ? NOTHING : formatNumber(value));

const FolderRow = ({ folder }: { folder: FolderSummary }) => (
  <TableRow>
    <TableCell className="max-w-80 whitespace-normal">
      <Link
        className="underline-offset-4 hover:underline"
        search={{ folder: folder.folder, page: 0, sourceId: folder.sourceId }}
        to="/folder"
      >
        <bdi>{folder.folder || "Main folder"}</bdi>
      </Link>
    </TableCell>
    <TableCell className="text-end tabular-nums">{numberOrNothing(folder.videos)}</TableCell>
    <TableCell className="text-end tabular-nums">
      {folder.duration === 0 ? NOTHING : formatLength(folder.duration)}
    </TableCell>
    <TableCell className="text-end tabular-nums">{numberOrNothing(folder.photos)}</TableCell>
    <TableCell className="whitespace-normal">{folder.cameras.join(", ") || "Unknown"}</TableCell>
    <TableCell>{folder.videos > 0 ? <FolderColor folder={folder} /> : NOTHING}</TableCell>
  </TableRow>
);

export const FolderTable = ({ folders }: FolderTableProps) => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Folder</TableHead>
        <TableHead className="text-end">Videos</TableHead>
        <TableHead className="text-end">Length</TableHead>
        <TableHead className="text-end">Photos</TableHead>
        <TableHead>Camera</TableHead>
        <TableHead>Color of the videos</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {folders.map((folder) => (
        <FolderRow folder={folder} key={folder.folder} />
      ))}
    </TableBody>
  </Table>
);
