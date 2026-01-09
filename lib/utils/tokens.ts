import { customAlphabet } from "nanoid";

// Create a custom nanoid generator with URL-safe characters
// Using only alphanumeric characters (uppercase and lowercase) for readability
const generateToken = customAlphabet(
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
  8
);

/**
 * Generate a unique 8-character invite token for groups
 */
export function generateInviteToken(): string {
  return generateToken();
}

