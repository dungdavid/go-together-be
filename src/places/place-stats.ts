import { Perspective } from '@prisma/client';

export interface PlaceStats {
  perspective: Record<Perspective, number>;
  region: { region: string | null; count: number }[];
}
