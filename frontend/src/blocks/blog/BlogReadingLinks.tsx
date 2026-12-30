import { ArrowRight, Rss } from "lucide-react";

import BLOG_RELEASED from "../../content/blog.json";
import { projectInquiryHref } from "../../content/builder";
import { FEED_URL } from "../../content/essays/essays";
import { TextLink } from "../../shared/design-system/Editorial";
import { useDotCopy } from "../../content/editable/useDotCopy";

/** Quiet, balanced closing plates below the archive: feeds & reader list beside project inquiries. */
export function BlogReadingLinks() {
  const blog = useDotCopy("blog", BLOG_RELEASED);
  return (
    <aside className="blog-reading-links" aria-label="Follow and connect">
      <section className="blog-plate blog-follow" data-house="dot" aria-labelledby="blog-follow-title">
        <p className="dot-label blog-coda-kicker">
          <Rss className="blog-support-icon" aria-hidden="true" />
          Reader feeds &amp; dispatches
        </p>
        <h2 id="blog-follow-title" className="dot-section-heading">Follow</h2>
        <p className="blog-coda-copy">{blog.followDescription}</p>
        <div className="blog-support-links">
          <TextLink href={FEED_URL}>Follow with RSS</TextLink>
          <TextLink href="/feed.json">JSON Feed</TextLink>
          <TextLink to="/readers" icon={<ArrowRight />}>Open the reader list</TextLink>
        </div>
      </section>

      <section className="blog-plate blog-contact" data-house="dot" aria-labelledby="blog-contact-title">
        <p className="dot-label blog-coda-kicker">
          <span className="blog-world-node" aria-hidden="true" />
          AI &amp; digital products
        </p>
        <h2 id="blog-contact-title" className="dot-section-heading">{blog.contactTitle}</h2>
        <p className="blog-coda-copy">{blog.contactDescription}</p>
        <div className="blog-support-links">
          <TextLink to={projectInquiryHref()} icon={<ArrowRight />}>Discuss a project</TextLink>
          <TextLink to="/about#about-products" icon={<ArrowRight />}>View projects</TextLink>
        </div>
      </section>
    </aside>
  );
}
