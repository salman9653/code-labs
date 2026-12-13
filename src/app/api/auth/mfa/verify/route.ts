import { verifyTotp } from '@/features/auth/mfa-actions';
import { redirectAfterPost } from '@/lib/http/post-form';

export const POST = redirectAfterPost(verifyTotp);
