import { type MouseEvent, type ReactNode, useId, useRef, useSyncExternalStore } from 'react'

/** Keep in step with the phone rules in styles.css. The second part catches phones held sideways. */
const phoneQuery = matchMedia('(max-width: 860px), (max-height: 500px)')
const watch = (update: () => void) => {
  phoneQuery.addEventListener('change', update)
  return () => phoneQuery.removeEventListener('change', update)
}

/** On phones the board and its controls fill the screen without scrolling, so the rest goes in sheets. */
export const usePhone = () => useSyncExternalStore(watch, () => phoneQuery.matches)

/**
 * A button that opens its contents over the bottom of the screen. The contents stay mounted while closed.
 * A button inside marked `data-close` also closes the sheet.
 */
export function Sheet({ label, children }: { label: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const onClick = (e: MouseEvent) => {
    const target = e.target as Element
    // The contents cover the dialog, so a click on the dialog itself is on the backdrop.
    if (target === dialog.current || target.closest('[data-close]')) dialog.current!.close()
  }
  return (
    <>
      <button aria-haspopup="dialog" onClick={() => dialog.current!.showModal()}>{label}</button>
      <dialog className="sheet" ref={dialog} aria-labelledby={title} onClick={onClick}>
        <div className="sheet-body">
          <div className="sheet-top">
            <h2 id={title}>{label}</h2>
            <button data-close="">Close</button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  )
}

/** Options that fold away: in place on a wide screen, in a sheet on a phone. */
export function Fold({ label, open, children }: { label: string; open?: boolean; children: ReactNode }) {
  if (usePhone()) return <Sheet label={label}>{children}</Sheet>
  return (
    <details className="setup" open={open}>
      <summary>{label}</summary>
      {children}
    </details>
  )
}
