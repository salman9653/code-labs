import { workspaceCommand } from '@/features/workspaces/mutations';
import { redirectAfterPost } from '@/lib/http/post-form';

export const POST = redirectAfterPost(form => workspaceCommand('school', 'create', '/signup/school', form));
