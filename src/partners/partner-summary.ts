import { User } from '@prisma/client';

export interface PartnerSummary {
  id: string;
  username: string;
  displayName: string;
  photoUrl: string | null;
}

export function toPartnerSummary(user: User): PartnerSummary {
  return { id: user.id, username: user.username, displayName: user.displayName, photoUrl: user.photoUrl };
}
