import * as Popover from "@radix-ui/react-popover";
import { Share2 } from "lucide-react";
import { useState } from "react";

import { ShareActions } from "./ShareActions";
import { prefersDeviceSheet, shareFromDevice, useSharedPiece, type Shared } from "./shared";
import "./share.css";
import { DotButton } from "../../shared/DotButton";

/**
 * One quiet control that passes the piece on. A phone opens its own sheet; elsewhere a small panel
 * offers the address and a few plain links. Nothing is counted, and no total is ever shown (L5).
 */
export function ShareMenu({ piece, label = "Share", align = "end" }: {
  /** Defaults to the piece around it. */
  piece?: Pick<Shared, "url" | "title">;
  label?: string;
  align?: "start" | "end";
}) {
  const around = useSharedPiece();
  const shared = piece ?? around;
  const [open, setOpen] = useState(false);
  if (!shared) return null;
  return (
    <Popover.Root open={open} onOpenChange={async (next) => {
      if (next && prefersDeviceSheet() && await shareFromDevice({ title: shared.title, url: shared.url })) return;
      setOpen(next);
    }}>
      <Popover.Trigger asChild><DotButton variant="quiet" className="share-trigger" aria-label={`${label}: ${shared.title}`} icon={<Share2 />} label={label} /></Popover.Trigger>
      <Popover.Content className="share-panel" align={align} sideOffset={6} collisionPadding={16} aria-label="Share this piece">
        <ShareActions url={shared.url} title={shared.title} />
      </Popover.Content>
    </Popover.Root>
  );
}
