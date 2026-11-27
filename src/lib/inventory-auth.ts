import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

const SESSION_COOKIE = "cociligan_inventory_session";
const SESSION_DURATION = 60 * 60 * 24 * 7;
// Binds the token to this portal; all portals share AUTH_SECRET.
const SESSION_AUDIENCE = "cociligan:inventory";

function getSecretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured");
  }
  return new TextEncoder().encode(secret);
}

export type InventorySessionPayload = {
  inventoryAdminId: string;
  username: string;
  // Set when the attendance portal's super admin signed in here.
  superAdminId?: string;
};

export async function verifyInventoryCredentials(
  username: string,
  password: string
) {
  const admin = await prisma.inventoryAdmin.findUnique({ where: { username } });
  if (admin && (await bcrypt.compare(password, admin.passwordHash))) {
    return { id: admin.id, username: admin.username, superAdminId: undefined };
  }

  // The attendance portal's super admin can sign in here with the same
  // username and password. Department admins cannot.
  const superAdmin = await prisma.admin.findUnique({ where: { username } });
  if (
    superAdmin &&
    superAdmin.role === "SUPER_ADMIN" &&
    (await bcrypt.compare(password, superAdmin.passwordHash))
  ) {
    return {
      id: `super:${superAdmin.id}`,
      username: superAdmin.username,
      superAdminId: superAdmin.id,
    };
  }

  return null;
}

export async function createInventorySession(
  inventoryAdminId: string,
  username: string,
  superAdminId?: string
) {
  const token = await new SignJWT({
    inventoryAdminId,
    username,
    ...(superAdminId ? { superAdminId } : {}),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setAudience(SESSION_AUDIENCE)
    .setExpirationTime(`${SESSION_DURATION}s`)
    .sign(getSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_DURATION,
    path: "/",
  });
}

export async function getInventorySession(): Promise<InventorySessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      audience: SESSION_AUDIENCE,
    });
    if (typeof payload.inventoryAdminId !== "string" || !payload.inventoryAdminId) return null;
    return {
      inventoryAdminId: payload.inventoryAdminId,
      username: payload.username as string,
      ...(typeof payload.superAdminId === "string" && payload.superAdminId
        ? { superAdminId: payload.superAdminId }
        : {}),
    };
  } catch {
    return null;
  }
}

export async function destroyInventorySession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function requireInventorySession() {
  const session = await getInventorySession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session;
}

// Editing saved records is for the super admin only. That is either a super
// admin signed in to the inventory portal, or a browser also signed in to the
// attendance portal as super admin. The role is read from the database each
// time, so a demoted or deleted account loses the right at once.
export async function canEditInventoryRecords() {
  const session = await getInventorySession();
  if (!session) return false;
  if (session.superAdminId) {
    const admin = await prisma.admin.findUnique({
      where: { id: session.superAdminId },
      select: { role: true },
    });
    if (admin?.role === "SUPER_ADMIN") return true;
  }
  return isSuperAdmin(await getSession());
}

export { SESSION_COOKIE as INVENTORY_SESSION_COOKIE };
