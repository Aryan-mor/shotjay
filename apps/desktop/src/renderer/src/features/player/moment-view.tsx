import { useRef, useState } from "react";
import type { MomentDetails } from "@/features/moments/use-moments";
import { thumbnailUrl } from "../../../../shared/media-url";
import { BestRange } from "./best-range";
import { PeopleList } from "./people-list";
import { SpeechList } from "./speech-list";
import { usePreview } from "./use-preview";

const BOX = "h-[52vh] w-full rounded-lg bg-black object-contain";

interface VideoProps {
  moment: MomentDetails;
  poster: string | undefined;
  /** Where to start, in milliseconds from the start of the file. */
  startAt: number | undefined;
  url: string | undefined;
}

const Video = ({ moment, poster, startAt, url }: VideoProps) => {
  const video = useRef<HTMLVideoElement>(null);
  const [position, setPosition] = useState(0);

  const seek = (time: number): void => {
    if (video.current) {
      video.current.currentTime = time / 1000;
      void video.current.play();
    }
  };

  return (
    <>
      <video
        autoPlay
        className={BOX}
        controls
        loop
        onLoadedMetadata={({ currentTarget }) => {
          if (startAt !== undefined) {
            currentTarget.currentTime = Math.max(startAt - moment.start, 0) / 1000;
          }
        }}
        onTimeUpdate={({ currentTarget }) => {
          setPosition(currentTarget.currentTime * 1000);
        }}
        poster={poster}
        ref={video}
        src={url}
      />
      <BestRange moment={moment} onSeek={seek} position={position} />
      <SpeechList
        momentId={moment.id}
        onSeek={(at) => {
          seek(Math.max(at - moment.start, 0));
        }}
      />
    </>
  );
};

/** Shows the thumbnail at once and the moving or larger picture as soon as it is ready. */
interface MomentViewProps {
  moment: MomentDetails;
  startAt: number | undefined;
}

export const MomentView = ({ moment, startAt }: MomentViewProps) => {
  const { problem, url } = usePreview(moment.id);
  const { fileId, kind, pictures, pictureSet } = moment;
  const first = pictures[0];
  const picture = first === undefined ? undefined : thumbnailUrl(fileId, pictureSet, first);
  return (
    <>
      {kind === "video" ? (
        <Video moment={moment} poster={picture} startAt={startAt} url={url} />
      ) : (
        <img alt={moment.name} className={BOX} src={url ?? picture} />
      )}
      <PeopleList momentId={moment.id} />
      {problem ? (
        <p className="text-sm text-destructive" role="alert">
          {problem}
        </p>
      ) : null}
    </>
  );
};
