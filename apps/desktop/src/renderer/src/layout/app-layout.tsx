import { Outlet } from "@tanstack/react-router";
import type { IndexingStatus } from "@/features/indexing/progress";
import { SidebarInset, SidebarProvider } from "@packages/ui/components/sidebar";
import { Toaster } from "@packages/ui/components/sonner";
import { AppSidebar } from "./app-sidebar";
import { TitleBar } from "./title-bar";
import { useLiveData } from "./use-live-data";

export const AppLayout = ({ status }: { status: IndexingStatus }) => {
  useLiveData();
  return (
    <SidebarProvider className="h-svh min-h-0 flex-col overflow-hidden">
      <TitleBar status={status} />
      <div className="flex h-(--content-height) w-full">
        <AppSidebar status={status} />
        <SidebarInset className="min-w-0 overflow-y-auto">
          <main className="w-full p-6">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
      <Toaster />
    </SidebarProvider>
  );
};
