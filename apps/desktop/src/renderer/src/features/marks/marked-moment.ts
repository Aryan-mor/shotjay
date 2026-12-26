import type { MomentDetails } from "@/features/moments/use-moments";

/** For everything with which the user says something about a moment. */
export interface MarkedMomentProps {
  moment: MomentDetails;
  /** Reads the moments of the file again. */
  onChange: (fileId: MomentDetails["fileId"]) => void;
}
