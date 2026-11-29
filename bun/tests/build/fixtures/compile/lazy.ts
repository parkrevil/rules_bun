import { thrower } from "./thrower.ts";

export const two = 2;

/** The stack of the error thrower throws. */
export function stack(): string {
  try {
    thrower();
  } catch (error) {
    return String((error as Error).stack);
  }
  return "no error";
}
