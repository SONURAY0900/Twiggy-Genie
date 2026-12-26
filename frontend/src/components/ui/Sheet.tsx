import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
export function Sheet({
  title,
  children,
  close,
  drawer = false,
  wide = false,
  dismissible = true,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  drawer?: boolean;
  wide?: boolean;
  dismissible?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v && dismissible) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          aria-describedby={undefined}
          className={"sheet " + (drawer ? "drawer" : wide ? "wide" : "")}
        >
          <div className="row between mb-5">
            <Dialog.Title>{title}</Dialog.Title>
            {dismissible && (
              <Dialog.Close className="icon" aria-label="Close">
                <X size={19} />
              </Dialog.Close>
            )}
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
