import { Link, useLocation } from "@tanstack/react-router";
import { needsLook, type IndexingStatus } from "@/features/indexing/progress";
import { INDEXING, SECTION_GROUPS, type Section } from "@/sections";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@packages/ui/components/sidebar";
import iconUrl from "@packages/ui/icon.svg";
import { version } from "../../../../package.json";

interface NavLinkProps {
  /** Something on this page needs a look. */
  hasAlert: boolean;
  section: Section;
}

const NavLink = ({ hasAlert, section }: NavLinkProps) => {
  const isActive = useLocation({
    select: ({ pathname }) => pathname === section.path || pathname === section.innerPath,
  });
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive} tooltip={section.title}>
        <Link to={section.path}>
          <section.icon />
          <span>{section.title}</span>
          {hasAlert ? (
            <span className="ms-auto size-2 shrink-0 rounded-full bg-warning">
              <span className="sr-only">Needs a look</span>
            </span>
          ) : null}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

export const AppSidebar = ({ status }: { status: IndexingStatus }) => (
  <Sidebar className="top-(--titlebar-height) h-(--content-height) select-none" collapsible="icon">
    <SidebarHeader>
      <div className="flex items-center gap-2 p-1.5 group-data-[collapsible=icon]:px-1">
        <img
          alt=""
          className="size-8 group-data-[collapsible=icon]:size-6"
          draggable={false}
          src={iconUrl}
        />
        <span className="truncate font-semibold group-data-[collapsible=icon]:hidden">Shotjay</span>
      </div>
    </SidebarHeader>
    <SidebarContent>
      {SECTION_GROUPS.map(({ sections, title }) => (
        <SidebarGroup key={title}>
          <SidebarGroupLabel>{title}</SidebarGroupLabel>
          <SidebarMenu>
            {sections.map((section) => (
              <NavLink
                hasAlert={section === INDEXING && needsLook(status)}
                key={section.path}
                section={section}
              />
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </SidebarContent>
    <SidebarFooter>
      <p className="truncate px-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
        {version}
      </p>
    </SidebarFooter>
    <SidebarRail />
  </Sidebar>
);
