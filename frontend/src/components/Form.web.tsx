import type { ReactNode } from "react";

// Password managers of phones and browsers suggest a strong password, fill in a saved one and offer to save only in a
// real form. `username`: whose password it is, where the form has no email field.
export function Form({ children, gap, username }: { children: ReactNode; gap: number; username?: string }) {
  return (
    <form method="post" onSubmit={(event) => event.preventDefault()} style={{ display: "flex", flexDirection: "column", gap, margin: 0 }}>
      {username !== undefined && <input type="text" name="username" autoComplete="username" value={username} readOnly tabIndex={-1} aria-hidden style={{ display: "none" }} />}
      {children}
    </form>
  );
}
