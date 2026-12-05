import { User, MaritalStatus } from '@prisma/client';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  maritalStatus: MaritalStatus | null;
}

export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    maritalStatus: user.maritalStatus,
  };
}
