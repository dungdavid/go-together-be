import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ChecklistItemsService } from './checklist-items.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlacesService } from '../places/places.service';

type MockChecklistItemDelegate = {
  create: jest.Mock;
  findMany: jest.Mock;
  findUnique: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
};

const OWNER_ID = 'user-1';

describe('ChecklistItemsService', () => {
  let service: ChecklistItemsService;
  let checklistItem: MockChecklistItemDelegate;
  let placesService: { findOne: jest.Mock; findOneForViewer: jest.Mock; assertOwner: jest.Mock };

  beforeEach(async () => {
    checklistItem = {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    placesService = { findOne: jest.fn(), findOneForViewer: jest.fn(), assertOwner: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChecklistItemsService,
        { provide: PrismaService, useValue: { checklistItem } },
        { provide: PlacesService, useValue: placesService },
      ],
    }).compile();

    service = module.get(ChecklistItemsService);
  });

  it('throws NotFoundException when the place does not exist on create', async () => {
    placesService.assertOwner.mockRejectedValue(new NotFoundException('Place #1 not found'));

    await expect(service.create('1', { label: 'Buy ticket' }, OWNER_ID)).rejects.toThrow(NotFoundException);
    expect(checklistItem.create).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when a non-owner creates a checklist item', async () => {
    placesService.assertOwner.mockRejectedValue(new ForbiddenException());

    await expect(service.create('1', { label: 'Buy ticket' }, OWNER_ID)).rejects.toThrow(ForbiddenException);
    expect(checklistItem.create).not.toHaveBeenCalled();
  });

  it('creates a checklist item for a place the user owns', async () => {
    placesService.assertOwner.mockResolvedValue({ id: '1', userId: OWNER_ID });
    const created = {
      id: 'c1',
      placeId: '1',
      label: 'Buy ticket',
      done: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    checklistItem.create.mockResolvedValue(created);

    const result = await service.create('1', { label: 'Buy ticket' }, OWNER_ID);

    expect(result).toEqual(created);
    expect(placesService.assertOwner).toHaveBeenCalledWith('1', OWNER_ID);
    expect(checklistItem.create).toHaveBeenCalledWith({ data: { placeId: '1', label: 'Buy ticket' } });
  });

  it('throws NotFoundException when the checklist item does not exist', async () => {
    checklistItem.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('updates a checklist item after verifying ownership', async () => {
    const existing = {
      id: 'c1',
      placeId: '1',
      label: 'Buy ticket',
      done: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    checklistItem.findUnique.mockResolvedValue(existing);
    placesService.assertOwner.mockResolvedValue({ id: '1', userId: OWNER_ID });
    const updated = { ...existing, done: true };
    checklistItem.update.mockResolvedValue(updated);

    const result = await service.update('c1', { done: true }, OWNER_ID);

    expect(placesService.assertOwner).toHaveBeenCalledWith('1', OWNER_ID);
    expect(result).toEqual(updated);
  });

  it('throws ForbiddenException when a non-owner updates a checklist item', async () => {
    checklistItem.findUnique.mockResolvedValue({ id: 'c1', placeId: '1' });
    placesService.assertOwner.mockRejectedValue(new ForbiddenException());

    await expect(service.update('c1', { done: true }, OWNER_ID)).rejects.toThrow(ForbiddenException);
    expect(checklistItem.update).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the place does not exist on findAllForPlace', async () => {
    placesService.findOneForViewer.mockRejectedValue(new NotFoundException('Place #1 not found'));

    await expect(service.findAllForPlace('1')).rejects.toThrow(NotFoundException);
    expect(checklistItem.findMany).not.toHaveBeenCalled();
  });

  it('returns checklist items for a place visible to the viewer', async () => {
    placesService.findOneForViewer.mockResolvedValue({ id: '1' });
    const items = [{ id: 'c1', placeId: '1', label: 'Buy ticket', done: false, createdAt: new Date(), updatedAt: new Date() }];
    checklistItem.findMany.mockResolvedValue(items);

    const result = await service.findAllForPlace('1', 'viewer-1');

    expect(placesService.findOneForViewer).toHaveBeenCalledWith('1', 'viewer-1');
    expect(result).toEqual(items);
  });

  it('removes a checklist item after verifying ownership', async () => {
    const existing = {
      id: 'c1',
      placeId: '1',
      label: 'Buy ticket',
      done: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    checklistItem.findUnique.mockResolvedValue(existing);
    placesService.assertOwner.mockResolvedValue({ id: '1', userId: OWNER_ID });
    checklistItem.delete.mockResolvedValue(existing);

    await service.remove('c1', OWNER_ID);

    expect(checklistItem.delete).toHaveBeenCalledWith({ where: { id: 'c1' } });
  });

  it('throws ForbiddenException when a non-owner removes a checklist item', async () => {
    checklistItem.findUnique.mockResolvedValue({ id: 'c1', placeId: '1' });
    placesService.assertOwner.mockRejectedValue(new ForbiddenException());

    await expect(service.remove('c1', OWNER_ID)).rejects.toThrow(ForbiddenException);
    expect(checklistItem.delete).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when removing a checklist item that does not exist', async () => {
    checklistItem.findUnique.mockResolvedValue(null);

    await expect(service.remove('missing', OWNER_ID)).rejects.toThrow(NotFoundException);
    expect(checklistItem.delete).not.toHaveBeenCalled();
  });
});
