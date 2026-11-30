import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Modal from "./Modal";
import Button from "./Button";
import { DialogContext } from "./useConfirm";
import type { ConfirmOptions, PromptOptions } from "./useConfirm";

type State =
  | { kind: "confirm"; opts: ConfirmOptions }
  | { kind: "prompt"; opts: PromptOptions }
  | null;

type Result = boolean | string | null;

export default function DialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(null);
  const [text, setText] = useState("");
  const resolver = useRef<((v: Result) => void) | null>(null);

  const confirm = useCallback(
    (opts: string | ConfirmOptions) =>
      new Promise<boolean>(resolve => {
        const o = typeof opts === "string" ? { message: opts } : opts;
        resolver.current = v => resolve(v === true);
        setState({ kind: "confirm", opts: o });
      }),
    []
  );

  const prompt = useCallback(
    (opts: PromptOptions) =>
      new Promise<string | null>(resolve => {
        resolver.current = v => resolve(typeof v === "string" ? v : null);
        setText("");
        setState({ kind: "prompt", opts });
      }),
    []
  );

  const api = useMemo(() => ({ confirm, prompt }), [confirm, prompt]);

  const close = (value: Result) => {
    resolver.current?.(value);
    resolver.current = null;
    setState(null);
  };

  const cancel = () => close(state?.kind === "prompt" ? null : false);

  return (
    <DialogContext.Provider value={api}>
      {children}

      {state?.kind === "confirm" && (() => {
        const o = state.opts;
        const danger = o.danger ?? /delete|remove|void|cancel|deactivate|permanently/i.test(o.message);
        return (
          <Modal open onClose={cancel} title={o.title ?? "Please confirm"} maxWidth={420}>
            <p className="text-sm text-gray-600 whitespace-pre-line mb-5">{o.message}</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={cancel} autoFocus={danger}>Go back</Button>
              <Button variant={danger ? "danger" : "primary"} onClick={() => close(true)} autoFocus={!danger}>
                {o.confirmLabel ?? "Confirm"}
              </Button>
            </div>
          </Modal>
        );
      })()}

      {state?.kind === "prompt" && (
        <Modal open onClose={cancel} title={state.opts.title} maxWidth={420}>
          <form onSubmit={e => { e.preventDefault(); close(text.trim()); }}>
            <label className="block text-sm font-medium text-gray-700 mb-1">{state.opts.label}</label>
            <input
              autoFocus
              className="w-full border border-gray-300 p-2 rounded text-sm mb-5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              value={text}
              placeholder={state.opts.placeholder}
              onChange={e => setText(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={cancel}>Go back</Button>
              <Button type="submit">{state.opts.confirmLabel ?? "Confirm"}</Button>
            </div>
          </form>
        </Modal>
      )}
    </DialogContext.Provider>
  );
}