import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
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
  const [opener] = useState(() => document.activeElement);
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
          onCloseAutoFocus={(event) => {
            if (opener instanceof HTMLElement && opener.isConnected) {
              event.preventDefault();
              opener.focus();
            }
          }}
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
