import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UserSummary } from './user-summary';
import { PaginatedResult } from '../common/paginated-result';

const SELECT = { id: true, displayName: true, username: true, photoUrl: true } as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListUsersQueryDto): Promise<PaginatedResult<UserSummary>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        select: SELECT,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.user.count(),
    ]);

    const data = users.map((user) => ({
      id: user.id,
      name: user.displayName,
      username: user.username,
      photoUrl: user.photoUrl,
    }));

    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }
}
