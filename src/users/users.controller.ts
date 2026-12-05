import { Controller, Get, Query } from '@nestjs/common';
import { UsersService } from './users.service';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UserSummary } from './user-summary';
import { PaginatedResult } from '../common/paginated-result';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll(@Query() query: ListUsersQueryDto): Promise<PaginatedResult<UserSummary>> {
    return this.usersService.findAll(query);
  }
}
