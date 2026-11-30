import { createContext, useContext } from "react";

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

export interface PromptOptions {
  title: string;
  label: string;
  placeholder?: string;
  confirmLabel?: string;
}

export interface DialogApi {
  confirm: (opts: string | ConfirmOptions) => Promise<boolean>;
  prompt: (opts: PromptOptions) => Promise<string | null>;
}

export const DialogContext = createContext<DialogApi | null>(null);

function useDialogs(): DialogApi {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error("Wrap the app in <DialogProvider>.");
  return ctx;
}

export const useConfirm = () => useDialogs().confirm;
export const usePrompt  = () => useDialogs().prompt;