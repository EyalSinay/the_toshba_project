import type { DomainUser } from '@/domain/types';
import { reviewImage } from './_review-image';

export interface RejectImageInput {
  actingUser: DomainUser;
  imageId: string;
  note?: string;
}

export async function rejectImage(input: RejectImageInput): Promise<void> {
  await reviewImage({
    ...input,
    decision: 'Rejected',
    message: input.note ? `התמונה שהעלית נדחתה: ${input.note}` : 'התמונה שהעלית נדחתה',
  });
}
