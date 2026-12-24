import { ClipColor } from "@/features/color/clip-color";
import { formatDate, formatFrameRate, formatLength, formatSize } from "@/lib/format";
import type { CommandOutput } from "@packages/core/commands";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@packages/ui/components/table";

type FolderFile = CommandOutput<"files.list">["files"][number];

const describePicture = ({ frameRate, height, width }: FolderFile): string => {
  if (!width || !height) {
    return "";
  }
  const size = `${width} × ${height}`;
  return frameRate ? `${size}, ${formatFrameRate(frameRate)} fps` : size;
};

/** What the user has to know about a file, besides its details. */
const FileNote = ({ file: { error, isMissing, state } }: { file: FolderFile }) => {
  if (isMissing) {
    return <p className="text-xs text-muted-foreground">Missing</p>;
  }
  if (state === "failed") {
    return <p className="text-xs whitespace-normal text-destructive">{error}</p>;
  }
  return state === "waiting" ? <p className="text-xs text-muted-foreground">Waiting</p> : null;
};

const FileRow = ({ file }: { file: FolderFile }) => (
  <TableRow>
    <TableCell className="max-w-80">
      <p className="truncate">
        <bdi>{file.name}</bdi>
      </p>
      <FileNote file={file} />
    </TableCell>
    <TableCell>{file.camera}</TableCell>
    <TableCell>{file.capturedAt ? formatDate(file.capturedAt) : null}</TableCell>
    <TableCell className="text-end tabular-nums">
      {file.duration === null ? null : formatLength(file.duration)}
    </TableCell>
    <TableCell className="tabular-nums">{describePicture(file)}</TableCell>
    <TableCell className="text-end tabular-nums">{formatSize(file.size)}</TableCell>
    <TableCell>
      {file.kind === "video" && file.state === "done" ? <ClipColor file={file} /> : null}
    </TableCell>
  </TableRow>
);

export const FileTable = ({ files }: { files: readonly FolderFile[] }) => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Name</TableHead>
        <TableHead>Camera</TableHead>
        <TableHead>Taken</TableHead>
        <TableHead className="text-end">Length</TableHead>
        <TableHead>Picture</TableHead>
        <TableHead className="text-end">Size</TableHead>
        <TableHead>Color</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {files.map((file) => (
        <FileRow file={file} key={file.id} />
      ))}
    </TableBody>
  </Table>
);
