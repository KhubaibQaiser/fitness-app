export type ConfirmDialogProps = {
  open: boolean;
  /** The question, naming the client: "Delete the draft plan for Demo client 14?" */
  title: string;
  /** What happens: "The draft is deleted. The published plan stays as it is." */
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
};
