import { User, MaritalStatus } from '@prisma/client';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  photoUrl: string | null;
  dateOfBirth: Date | null;
  maritalStatus: MaritalStatus | null;
}

export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    photoUrl: user.photoUrl,
    dateOfBirth: user.dateOfBirth,
    maritalStatus: user.maritalStatus,
  };
}
