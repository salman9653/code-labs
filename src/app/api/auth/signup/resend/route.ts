import { resendConfirmation } from '@/features/auth/email-actions';
import { redirectAfterPost } from '@/lib/http/post-form';

export const POST = redirectAfterPost(resendConfirmation);
