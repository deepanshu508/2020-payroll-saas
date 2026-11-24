"use client";

export type ToastVariant = "default" | "success" | "error";

type ToastHandler = (message: string, variant: ToastVariant) => void;

let handler: ToastHandler | null = null;

export function registerToast(h: ToastHandler) {
  handler = h;
}

export function toast(
  message: string,
  variant: ToastVariant = "success"
) {
  if (handler) handler(message, variant);
}
