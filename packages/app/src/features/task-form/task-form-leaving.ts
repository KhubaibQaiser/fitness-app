export type TaskFormLeaving = { title: string; line: string; keep: string; drop: string };

export const leaveUnsent = (line: string): TaskFormLeaving => ({
  title: 'Discard changes?',
  line,
  keep: 'Keep editing',
  drop: 'Discard',
});

export const leaveSent = (line: string): TaskFormLeaving => ({
  title: "Leave before it's confirmed?",
  line,
  keep: 'Stay here',
  drop: 'Leave',
});
