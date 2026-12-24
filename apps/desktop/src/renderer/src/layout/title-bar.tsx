import { IndexingLink } from "@/features/indexing/indexing-link";
import type { IndexingStatus } from "@/features/indexing/progress";
import { ThemeMenu } from "@/features/theme/theme-menu";
import { Separator } from "@packages/ui/components/separator";
import { SidebarTrigger } from "@packages/ui/components/sidebar";
import { CommandMenu } from "./command-menu";

export const TitleBar = ({ status }: { status: IndexingStatus }) => (
  <header className="titlebar flex h-(--titlebar-height) shrink-0 items-center gap-3 border-b bg-background">
    <SidebarTrigger aria-label="Open or close the menu" variant="outline" />
    <Separator className="h-6!" orientation="vertical" />
    <CommandMenu />
    <div className="ms-auto flex items-center gap-1">
      <IndexingLink status={status} />
      <ThemeMenu />
    </div>
  </header>
);
