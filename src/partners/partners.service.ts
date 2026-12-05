import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PartnerSummary, toPartnerSummary } from './partner-summary';

@Injectable()
export class PartnersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string): Promise<PartnerSummary[]> {
    const links = await this.prisma.userPartner.findMany({
      where: { userId },
      include: { partner: true },
      orderBy: { createdAt: 'asc' },
    });
    return links.map((link) => toPartnerSummary(link.partner));
  }

  async add(userId: string, partnerId: string): Promise<PartnerSummary> {
    if (partnerId === userId) {
      throw new BadRequestException('Không thể chọn chính mình làm partner');
    }

    const partner = await this.prisma.user.findUnique({ where: { id: partnerId } });
    if (!partner) {
      throw new NotFoundException('Partner không tồn tại');
    }

    try {
      await this.prisma.userPartner.create({ data: { userId, partnerId } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Partner này đã được thêm trước đó');
      }
      throw error;
    }

    return toPartnerSummary(partner);
  }

  async remove(userId: string, partnerId: string): Promise<void> {
    try {
      await this.prisma.userPartner.delete({ where: { userId_partnerId: { userId, partnerId } } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Partner không tồn tại trong danh sách');
      }
      throw error;
    }
  }
}
