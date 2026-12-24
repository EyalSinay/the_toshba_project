import type { DomainUser } from '@/domain/types';
import { reviewImage } from './_review-image';

export interface ApproveImageInput {
  actingUser: DomainUser;
  imageId: string;
}

export async function approveImage(input: ApproveImageInput): Promise<void> {
  await reviewImage({ ...input, decision: 'Approved', message: 'התמונה שהעלית אושרה' });
}
