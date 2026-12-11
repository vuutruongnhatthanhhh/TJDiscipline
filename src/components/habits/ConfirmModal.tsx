"use client";

import Modal from "@/components/Modal";
import { quietClass } from "./styles";

export default function ConfirmModal({
  open,
  title,
  confirmLabel,
  busy,
  onCancel,
  onConfirm,
  children,
}: {
  open: boolean;
  title: string;
  confirmLabel: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="text-sm leading-relaxed wrap-anywhere text-text-muted">{children}</p>
      <div className="mt-5 flex gap-2">
        <button type="button" autoFocus onClick={onCancel} className={`flex-1 ${quietClass}`}>
          Huỷ
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="flex-1 rounded-xl bg-sad px-4 py-3 text-sm font-bold text-[#2a1016] hover:bg-sad-soft disabled:opacity-50"
        >
          {busy ? "Đang xử lý..." : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
