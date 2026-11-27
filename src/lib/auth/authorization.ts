import type { RoleName } from "@prisma/client";

export function hasAnyRole(
  assignedRoles: readonly RoleName[],
  allowedRoles: readonly RoleName[],
): boolean {
  return assignedRoles.some((role) => allowedRoles.includes(role));
}
