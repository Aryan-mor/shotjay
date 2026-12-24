import { Link } from "@tanstack/react-router";
import { LIBRARY } from "@/sections";
import { Button } from "@packages/ui/components/button";
import { PageHeader } from "./page-header";

export const NotFoundPage = () => (
  <>
    <PageHeader summary="This page does not exist in Shotjay." title="Page not found" />
    <Button asChild>
      <Link to={LIBRARY.path}>Go to the library</Link>
    </Button>
  </>
);
