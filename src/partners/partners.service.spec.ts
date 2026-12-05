import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PartnersService } from './partners.service';
import { PrismaService } from '../prisma/prisma.service';

type MockUserDelegate = { findUnique: jest.Mock };
type MockUserPartnerDelegate = { findMany: jest.Mock; create: jest.Mock; delete: jest.Mock };

const OWNER_ID = 'user-1';
const PARTNER_ID = 'user-2';

function knownRequestError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('mock prisma error', { code, clientVersion: 'test' });
}

describe('PartnersService', () => {
  let service: PartnersService;
  let user: MockUserDelegate;
  let userPartner: MockUserPartnerDelegate;

  beforeEach(async () => {
    user = { findUnique: jest.fn() };
    userPartner = { findMany: jest.fn(), create: jest.fn(), delete: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [PartnersService, { provide: PrismaService, useValue: { user, userPartner } }],
    }).compile();

    service = module.get(PartnersService);
  });

  describe('findAll', () => {
    it('returns the partner summaries for the user', async () => {
      userPartner.findMany.mockResolvedValue([
        { partner: { id: PARTNER_ID, username: 'partner', displayName: 'Partner' } },
      ]);

      const result = await service.findAll(OWNER_ID);

      expect(userPartner.findMany).toHaveBeenCalledWith({
        where: { userId: OWNER_ID },
        include: { partner: true },
        orderBy: { createdAt: 'asc' },
      });
      expect(result).toEqual([{ id: PARTNER_ID, username: 'partner', displayName: 'Partner' }]);
    });
  });

  describe('add', () => {
    it('throws BadRequestException when adding yourself', async () => {
      await expect(service.add(OWNER_ID, OWNER_ID)).rejects.toThrow(BadRequestException);
      expect(user.findUnique).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the partner does not exist', async () => {
      user.findUnique.mockResolvedValue(null);

      await expect(service.add(OWNER_ID, PARTNER_ID)).rejects.toThrow(NotFoundException);
      expect(userPartner.create).not.toHaveBeenCalled();
    });

    it('creates the partner link and returns the partner summary', async () => {
      user.findUnique.mockResolvedValue({ id: PARTNER_ID, username: 'partner', displayName: 'Partner' });
      userPartner.create.mockResolvedValue({ id: 'link-1', userId: OWNER_ID, partnerId: PARTNER_ID });

      const result = await service.add(OWNER_ID, PARTNER_ID);

      expect(userPartner.create).toHaveBeenCalledWith({ data: { userId: OWNER_ID, partnerId: PARTNER_ID } });
      expect(result).toEqual({ id: PARTNER_ID, username: 'partner', displayName: 'Partner' });
    });

    it('throws ConflictException when the partner was already added', async () => {
      user.findUnique.mockResolvedValue({ id: PARTNER_ID, username: 'partner', displayName: 'Partner' });
      userPartner.create.mockRejectedValue(knownRequestError('P2002'));

      await expect(service.add(OWNER_ID, PARTNER_ID)).rejects.toThrow(ConflictException);
    });

    it('rethrows unexpected errors from create', async () => {
      user.findUnique.mockResolvedValue({ id: PARTNER_ID, username: 'partner', displayName: 'Partner' });
      const unexpected = new Error('boom');
      userPartner.create.mockRejectedValue(unexpected);

      await expect(service.add(OWNER_ID, PARTNER_ID)).rejects.toThrow(unexpected);
    });
  });

  describe('remove', () => {
    it('deletes the partner link', async () => {
      userPartner.delete.mockResolvedValue({ id: 'link-1' });

      await service.remove(OWNER_ID, PARTNER_ID);

      expect(userPartner.delete).toHaveBeenCalledWith({
        where: { userId_partnerId: { userId: OWNER_ID, partnerId: PARTNER_ID } },
      });
    });

    it('throws NotFoundException when the partner link does not exist', async () => {
      userPartner.delete.mockRejectedValue(knownRequestError('P2025'));

      await expect(service.remove(OWNER_ID, PARTNER_ID)).rejects.toThrow(NotFoundException);
    });

    it('rethrows unexpected errors from delete', async () => {
      const unexpected = new Error('boom');
      userPartner.delete.mockRejectedValue(unexpected);

      await expect(service.remove(OWNER_ID, PARTNER_ID)).rejects.toThrow(unexpected);
    });
  });
});
