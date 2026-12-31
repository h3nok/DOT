import type { BookOneManuscript, DotBookOneManifest } from "./dotBookOne";
import type { PublicationReleaseManifest } from "../../services/OrchestratorPublicationService";

export declare const WITHDRAWN_SECTION: "withdrawn";
export declare function manuscriptBookManifest(
  base: DotBookOneManifest,
  manuscript: BookOneManuscript | null | undefined,
): DotBookOneManifest | null;
export declare function isBookOneStudioRelease(delivery: PublicationReleaseManifest | null | undefined): boolean;
export declare function liveEditionNumber(delivery: PublicationReleaseManifest): number;
export declare function liveBookManifest(
  base: DotBookOneManifest,
  delivery: PublicationReleaseManifest | null | undefined,
): DotBookOneManifest | null;
