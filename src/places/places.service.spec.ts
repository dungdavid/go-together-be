import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PlacesService } from './places.service';
import { PrismaService } from '../prisma/prisma.service';
import { placeWithRelationsArgs } from './place-with-relations';

type MockPlaceDelegate = {
  create: jest.Mock;
  findMany: jest.Mock;
  findUnique: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
  count: jest.Mock;
  groupBy: jest.Mock;
};

const emptyRelations = { checklist: [], foodList: [], photos: [] };
const OWNER_ID = 'user-1';
const OTHER_USER_ID = 'user-2';

function buildPlace(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: '1',
    userId: OWNER_ID,
    name: 'Old',
    lat: 1,
    lng: 1,
    region: null,
    visitedAt: null,
    coverPhotoUrl: null,
    notes: null,
    perspective: 'shared',
    privacy: 'private',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...emptyRelations,
    ...overrides,
  };
}

describe('PlacesService', () => {
  let service: PlacesService;
  let place: MockPlaceDelegate;

  beforeEach(async () => {
    place = {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [PlacesService, { provide: PrismaService, useValue: { place } }],
    }).compile();

    service = module.get(PlacesService);
  });

  it('creates a place owned by the current user', async () => {
    const dto = { name: 'Da Lat', lat: 11.9404, lng: 108.4583 };
    const created = buildPlace({ name: 'Da Lat', lat: 11.9404, lng: 108.4583 });
    place.create.mockResolvedValue(created);

    const result = await service.create(dto, OWNER_ID);

    expect(result).toEqual(created);
    expect(place.create).toHaveBeenCalledWith({
      data: {
        userId: OWNER_ID,
        name: 'Da Lat',
        lat: 11.9404,
        lng: 108.4583,
        region: undefined,
        visitedAt: undefined,
        coverPhotoUrl: undefined,
        notes: undefined,
        perspective: undefined,
      },
      ...placeWithRelationsArgs,
    });
  });

  it('throws NotFoundException when the place does not exist', async () => {
    place.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  describe('findAllForUser', () => {
    it('paginates and filters by userId, defaulting page/limit', async () => {
      const places = [buildPlace()];
      place.findMany.mockResolvedValue(places);
      place.count.mockResolvedValue(1);

      const result = await service.findAllForUser(OWNER_ID, {});

      expect(place.findMany).toHaveBeenCalledWith({
        where: { userId: OWNER_ID },
        skip: 0,
        take: 20,
        ...placeWithRelationsArgs,
      });
      expect(place.count).toHaveBeenCalledWith({ where: { userId: OWNER_ID } });
      expect(result).toEqual({ data: places, meta: { page: 1, limit: 20, total: 1, totalPages: 1 } });
    });

    it('applies perspective filter and page/limit', async () => {
      place.findMany.mockResolvedValue([]);
      place.count.mockResolvedValue(45);

      const result = await service.findAllForUser(OWNER_ID, { page: 2, limit: 20, perspective: 'shared' });

      expect(place.findMany).toHaveBeenCalledWith({
        where: { userId: OWNER_ID, perspective: 'shared' },
        skip: 20,
        take: 20,
        ...placeWithRelationsArgs,
      });
      expect(result.meta).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 });
    });

    it('falls back to public places across all users when there is no viewer', async () => {
      const publicPlace = buildPlace({ privacy: 'public' });
      place.findMany.mockResolvedValue([publicPlace]);
      place.count.mockResolvedValue(1);

      const result = await service.findAllForUser(undefined, {});

      expect(place.findMany).toHaveBeenCalledWith({
        where: { privacy: 'public' },
        skip: 0,
        take: 20,
        ...placeWithRelationsArgs,
      });
      expect(place.count).toHaveBeenCalledWith({ where: { privacy: 'public' } });
      expect(result.data).toEqual([publicPlace]);
    });

    it('combines the public-only filter with perspective when there is no viewer', async () => {
      place.findMany.mockResolvedValue([]);
      place.count.mockResolvedValue(0);

      await service.findAllForUser(undefined, { perspective: 'shared' });

      expect(place.findMany).toHaveBeenCalledWith({
        where: { privacy: 'public', perspective: 'shared' },
        skip: 0,
        take: 20,
        ...placeWithRelationsArgs,
      });
    });
  });

  describe('getStats', () => {
    it('fills missing perspectives with 0 and returns region counts', async () => {
      place.groupBy
        .mockResolvedValueOnce([{ perspective: 'shared', _count: 4 }])
        .mockResolvedValueOnce([
          { region: 'Đà Lạt', _count: 3 },
          { region: null, _count: 1 },
        ]);

      const stats = await service.getStats(OWNER_ID);

      expect(stats).toEqual({
        perspective: { shared: 4, partnerA: 0, partnerB: 0 },
        region: [
          { region: 'Đà Lạt', count: 3 },
          { region: null, count: 1 },
        ],
      });
    });
  });

  describe('assertOwner', () => {
    it('returns the place when the user owns it', async () => {
      const existing = buildPlace();
      place.findUnique.mockResolvedValue(existing);

      await expect(service.assertOwner('1', OWNER_ID)).resolves.toEqual(existing);
    });

    it('throws ForbiddenException when the user does not own the place', async () => {
      place.findUnique.mockResolvedValue(buildPlace());

      await expect(service.assertOwner('1', OTHER_USER_ID)).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFoundException when the place does not exist', async () => {
      place.findUnique.mockResolvedValue(null);

      await expect(service.assertOwner('missing', OWNER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOneForViewer', () => {
    it('returns a public place to anyone, including anonymous viewers', async () => {
      const existing = buildPlace({ privacy: 'public' });
      place.findUnique.mockResolvedValue(existing);

      await expect(service.findOneForViewer('1', undefined)).resolves.toEqual(existing);
      await expect(service.findOneForViewer('1', OTHER_USER_ID)).resolves.toEqual(existing);
    });

    it('returns a private place to its owner', async () => {
      const existing = buildPlace({ privacy: 'private' });
      place.findUnique.mockResolvedValue(existing);

      await expect(service.findOneForViewer('1', OWNER_ID)).resolves.toEqual(existing);
    });

    it('throws NotFoundException for a private place viewed by a non-owner or anonymous viewer', async () => {
      place.findUnique.mockResolvedValue(buildPlace({ privacy: 'private' }));

      await expect(service.findOneForViewer('1', OTHER_USER_ID)).rejects.toThrow(NotFoundException);
      await expect(service.findOneForViewer('1', undefined)).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when the place does not exist', async () => {
      place.findUnique.mockResolvedValue(null);

      await expect(service.findOneForViewer('missing', OWNER_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('updates a place after verifying ownership', async () => {
      const existing = buildPlace();
      place.findUnique.mockResolvedValue(existing);
      const updated = { ...existing, name: 'New' };
      place.update.mockResolvedValue(updated);

      const result = await service.update('1', { name: 'New' }, OWNER_ID);

      expect(result).toEqual(updated);
    });

    it('throws ForbiddenException when a non-owner tries to update', async () => {
      place.findUnique.mockResolvedValue(buildPlace());

      await expect(service.update('1', { name: 'New' }, OTHER_USER_ID)).rejects.toThrow(ForbiddenException);
      expect(place.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('removes a place after verifying ownership', async () => {
      const existing = buildPlace();
      place.findUnique.mockResolvedValue(existing);
      place.delete.mockResolvedValue(existing);

      await service.remove('1', OWNER_ID);

      expect(place.delete).toHaveBeenCalledWith({ where: { id: '1' } });
    });

    it('throws ForbiddenException when a non-owner tries to remove', async () => {
      place.findUnique.mockResolvedValue(buildPlace());

      await expect(service.remove('1', OTHER_USER_ID)).rejects.toThrow(ForbiddenException);
      expect(place.delete).not.toHaveBeenCalled();
    });
  });
});
