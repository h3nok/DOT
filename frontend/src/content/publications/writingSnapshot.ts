// The static build and Studio use the same release identifier. A date or title
// cannot distinguish two edits published on the same day at the same URL.
export const WRITING_RELEASE_META = "dot:writing-release";
export const WRITING_RSS_NAMESPACE = "https://dotheory.org/ns/writing";

export function writingSnapshotId(workId: string, version: number): string {
  return `${workId}@${version}`;
}
