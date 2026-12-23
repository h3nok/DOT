# ADR-0068: The site stores what it publishes, so reading does not depend on the service

- **Status:** Proposed
- **Date:** 2026-12-23
- **Deciders:** Founder: "the readers, editors. Are they public ready. The entire platform"

## Context

Every released piece is written into its own static page (ADR-0033), but the page then asks the
orchestrator for the piece again and, if it could not answer, replaced the text with "This piece could
not be loaded." One API instance and one small database stood between readers and writing the
site already held. Public reads are also limited per address, so a school, an office or a mobile
network that shares one address could be refused together when a letter travels.

## Decision

1. Each build stores the released catalog, every release with its text and pictures, and the published
   page copy under `/stored/`. It stores only what the public delivery API already gives anyone.
2. Readers are given the service's answer first. If it is unreachable, fails, refuses (429) or takes
   longer than six seconds, they are given the stored copy, in the full reading view.
3. An answer about the piece itself (404, withdrawn) is final. A stored withdrawal stays a withdrawal.
4. The Studio never edits from a stored copy; drafts are only ever read from the service.

Serves L1 and L10 (the text is there when someone comes to read) and L9 (no third-party service is
added). Violates none.

## Consequences

While the service is away, readers see the edition from the last build, at most about 15 minutes older
than the newest release, and a withdrawal made in that time appears once the service or the next build
answers. Each build also downloads the released pictures. Signing in, subscribing and
writing to the author still need the service and say so.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Raise the request limits only | One line | Does nothing when the service is down | Rejected |
| Always read the stored copy | No service needed to read | A new version would wait for the next build | Rejected |
| Service first, stored copy behind it | Newest when possible, always readable | Pictures downloaded at build | Chosen |
