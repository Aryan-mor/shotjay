import { useRouter } from "@tanstack/react-router";
import { Button } from "@packages/ui/components/button";
import { PageHeader } from "./page-header";

export const ProblemPage = ({ error }: { error: unknown }) => {
  const router = useRouter();
  return (
    <>
      <PageHeader
        summary={error instanceof Error ? error.message : String(error)}
        title="This page could not be opened"
      />
      <Button
        onClick={() => {
          void router.invalidate();
        }}
      >
        Try again
      </Button>
    </>
  );
};
