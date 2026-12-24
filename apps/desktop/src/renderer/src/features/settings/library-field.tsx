import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@packages/ui/components/button";

export const LibraryField = ({ folder }: { folder: string }) => {
  const router = useRouter();

  const change = async (): Promise<void> => {
    const problem = await window.shotjay.library.change();
    if (problem) {
      toast.error(problem);
    }
    await router.invalidate();
  };

  return (
    <section>
      <h2 className="mb-1.5 font-medium">Library</h2>
      <p className="mb-3 max-w-[65ch] text-sm text-muted-foreground">
        What Shotjay finds out about your footage is saved here. Choose an empty folder to start a
        new library, or a folder with a library to open it.
      </p>
      <p className="mb-3 text-sm break-all">
        <bdi>{folder}</bdi>
      </p>
      <Button
        onClick={() => {
          void change();
        }}
        variant="outline"
      >
        Open or create a library
      </Button>
    </section>
  );
};
