import { useNavigate } from "@tanstack/react-router";
import { ImageUp } from "lucide-react";
import type { DragEvent, ReactNode } from "react";
import { SEARCH } from "@/sections";
import { Button } from "@packages/ui/components/button";
import type { MomentFilter } from "./moment-filter";

/** Starts a search with a picture. The typed words give way to it. */
const useSearchByPicture = (filter: MomentFilter): ((picture: string) => void) => {
  const navigate = useNavigate();
  return (picture) => {
    void navigate({
      search: { ...filter, like: undefined, picture, text: undefined, withMoods: undefined },
      to: SEARCH.path,
    });
  };
};

export const PictureButton = ({ filter }: { filter: MomentFilter }) => {
  const search = useSearchByPicture(filter);
  return (
    <Button
      className="h-11"
      onClick={() => {
        void window.shotjay.library.choosePicture().then((picture) => {
          if (picture) {
            search(picture);
          }
        });
      }}
      variant="outline"
    >
      <ImageUp />
      Search with a picture
    </Button>
  );
};

/** A picture that is dropped anywhere on the page is searched with. */
export const PictureDrop = ({
  children,
  filter,
}: {
  children: ReactNode;
  filter: MomentFilter;
}) => {
  const search = useSearchByPicture(filter);
  const allow = (event: DragEvent): void => {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
    }
  };
  return (
    <div
      className="min-h-full"
      onDragOver={allow}
      onDrop={(event) => {
        event.preventDefault();
        const [file] = event.dataTransfer.files;
        if (file) {
          search(window.shotjay.pathOfFile(file));
        }
      }}
    >
      {children}
    </div>
  );
};
