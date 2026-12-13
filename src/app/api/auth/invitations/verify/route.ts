import { verifyInvitationCode } from '@/features/auth/invitation-actions';
import { redirectAfterPost } from '@/lib/http/post-form';

export const POST = redirectAfterPost(verifyInvitationCode);
