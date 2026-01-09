import { cookies } from "next/headers";
import { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";

const COOKIE_NAME = "group-link-session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days in seconds

export interface MemberSession {
  memberId: string;
  groupToken: string;
}

/**
 * Set the member session cookie
 */
export async function setMemberSession(session: MemberSession) {
  const cookieStore = await cookies();
  
  cookieStore.set(COOKIE_NAME, JSON.stringify(session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
  });
}

/**
 * Get the member session from cookies
 */
export async function getMemberSession(): Promise<MemberSession | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(COOKIE_NAME);

  if (!sessionCookie?.value) {
    return null;
  }

  try {
    const session = JSON.parse(sessionCookie.value) as MemberSession;
    
    // Validate session structure
    if (session.memberId && session.groupToken) {
      return session;
    }
    
    return null;
  } catch {
    return null;
  }
}

/**
 * Delete the member session cookie
 */
export async function deleteMemberSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/**
 * Get member session from cookies (for use in Server Actions/Route Handlers)
 * This version accepts a cookies instance for use in different contexts
 */
export function getMemberSessionFromCookies(
  cookieStore: ReadonlyRequestCookies
): MemberSession | null {
  const sessionCookie = cookieStore.get(COOKIE_NAME);

  if (!sessionCookie?.value) {
    return null;
  }

  try {
    const session = JSON.parse(sessionCookie.value) as MemberSession;
    
    // Validate session structure
    if (session.memberId && session.groupToken) {
      return session;
    }
    
    return null;
  } catch {
    return null;
  }
}

