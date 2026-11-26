import type {
  CreateTrackInput,
  InternshipBatchDTO,
  InternshipTrackDTO,
  StudentDTO,
  UpdateTrackInput,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import {
  serializeBatch,
  serializeStudent,
  studentUserSelect,
} from '../students/students.select.js';

function serializeTrack(track: {
  id: string;
  name: string;
  description: string;
  recommendedDurationWeeks: number | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { assignments?: number; batches?: number };
}): InternshipTrackDTO {
  return {
    id: track.id,
    name: track.name,
    description: track.description,
    recommendedDurationWeeks: track.recommendedDurationWeeks,
    isActive: track.isActive,
    createdAt: track.createdAt.toISOString(),
    updatedAt: track.updatedAt.toISOString(),
    ...(track._count
      ? {
          _count: {
            assignments: track._count.assignments ?? 0,
            batches: track._count.batches ?? 0,
          },
        }
      : {}),
  };
}

export async function listTracks(): Promise<InternshipTrackDTO[]> {
  const tracks = await prisma.internshipTrack.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
          batches: true,
        },
      },
    },
  });

  return tracks.map(serializeTrack);
}

export async function createTrack(input: CreateTrackInput): Promise<InternshipTrackDTO> {
  const existing = await prisma.internshipTrack.findFirst({
    where: { name: { equals: input.name.trim(), mode: 'insensitive' } },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'An internship track with this name already exists', 'TRACK_EXISTS');
  }

  const track = await prisma.internshipTrack.create({
    data: {
      name: input.name.trim(),
      description: input.description.trim(),
      recommendedDurationWeeks: input.recommendedDurationWeeks ?? null,
      isActive: input.isActive ?? true,
    },
    include: {
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
          batches: true,
        },
      },
    },
  });

  return serializeTrack(track);
}

export interface TrackDetailsResult {
  track: InternshipTrackDTO;
  assignedStudents: StudentDTO[];
  batches: InternshipBatchDTO[];
}

export async function getTrackById(trackId: string): Promise<TrackDetailsResult> {
  const track = await prisma.internshipTrack.findUnique({
    where: { id: trackId },
    include: {
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
          batches: true,
        },
      },
      batches: {
        orderBy: { startDate: 'desc' },
        include: {
          _count: {
            select: {
              assignments: { where: { isCurrent: true } },
            },
          },
        },
      },
    },
  });

  if (!track) {
    throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
  }

  const assignedRows = await prisma.user.findMany({
    where: {
      trackAssignments: {
        some: {
          trackId,
          isCurrent: true,
        },
      },
    },
    select: studentUserSelect,
    orderBy: { fullName: 'asc' },
  });

  return {
    track: serializeTrack(track),
    assignedStudents: assignedRows.map(serializeStudent),
    batches: track.batches.map((b) => ({
      ...serializeBatch(b),
      _count: { assignments: b._count.assignments },
    })),
  };
}

export async function updateTrack(
  trackId: string,
  input: UpdateTrackInput,
): Promise<InternshipTrackDTO> {
  const existing = await prisma.internshipTrack.findUnique({
    where: { id: trackId },
    select: { id: true, name: true },
  });

  if (!existing) {
    throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
  }

  if (input.name && input.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await prisma.internshipTrack.findFirst({
      where: {
        id: { not: trackId },
        name: { equals: input.name.trim(), mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppError(409, 'An internship track with this name already exists', 'TRACK_EXISTS');
    }
  }

  const updated = await prisma.internshipTrack.update({
    where: { id: trackId },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.recommendedDurationWeeks !== undefined
        ? { recommendedDurationWeeks: input.recommendedDurationWeeks }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
          batches: true,
        },
      },
    },
  });

  return serializeTrack(updated);
}

export async function updateTrackStatus(
  trackId: string,
  isActive: boolean,
): Promise<InternshipTrackDTO> {
  const existing = await prisma.internshipTrack.findUnique({
    where: { id: trackId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
  }

  const updated = await prisma.internshipTrack.update({
    where: { id: trackId },
    data: { isActive },
    include: {
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
          batches: true,
        },
      },
    },
  });

  return serializeTrack(updated);
}
