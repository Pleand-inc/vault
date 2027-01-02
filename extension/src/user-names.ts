export const isOneUserName = (one: string | undefined, other: string) =>
  one?.trim().toLowerCase() === other.trim().toLowerCase();
