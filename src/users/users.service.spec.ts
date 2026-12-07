import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';

type MockUserDelegate = { findMany: jest.Mock; count: jest.Mock };

describe('UsersService', () => {
  let service: UsersService;
  let user: MockUserDelegate;

  beforeEach(async () => {
    user = { findMany: jest.fn(), count: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: { user } }],
    }).compile();

    service = module.get(UsersService);
  });

  it('paginates and maps displayName to name, defaulting page/limit', async () => {
    user.findMany.mockResolvedValue([
      { id: '1', displayName: 'Dung', username: 'dung', photoUrl: 'https://example.com/a.jpg' },
      { id: '2', displayName: 'An', username: 'an', photoUrl: null },
    ]);
    user.count.mockResolvedValue(2);

    const result = await service.findAll({});

    expect(user.findMany).toHaveBeenCalledWith({
      where: {},
      select: { id: true, displayName: true, username: true, photoUrl: true },
      skip: 0,
      take: 20,
      orderBy: { createdAt: 'asc' },
    });
    expect(result).toEqual({
      data: [
        { id: '1', name: 'Dung', username: 'dung', photoUrl: 'https://example.com/a.jpg' },
        { id: '2', name: 'An', username: 'an', photoUrl: null },
      ],
      meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });
  });

  it('applies page/limit to skip/take', async () => {
    user.findMany.mockResolvedValue([]);
    user.count.mockResolvedValue(45);

    const result = await service.findAll({ page: 2, limit: 20 });

    expect(user.findMany).toHaveBeenCalledWith({
      where: {},
      select: { id: true, displayName: true, username: true, photoUrl: true },
      skip: 20,
      take: 20,
      orderBy: { createdAt: 'asc' },
    });
    expect(result.meta).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 });
  });

  it('filters by displayName/username (case-insensitive) when search is provided', async () => {
    user.findMany.mockResolvedValue([]);
    user.count.mockResolvedValue(0);

    await service.findAll({ search: 'dung' });

    const expectedWhere = {
      OR: [
        { displayName: { contains: 'dung', mode: 'insensitive' } },
        { username: { contains: 'dung', mode: 'insensitive' } },
      ],
    };
    expect(user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expectedWhere }),
    );
    expect(user.count).toHaveBeenCalledWith({ where: expectedWhere });
  });
});
