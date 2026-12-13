import { completeProfile } from '@/features/auth/actions';
import { redirectAfterPost } from '@/lib/http/post-form';

export const POST = redirectAfterPost(completeProfile);
