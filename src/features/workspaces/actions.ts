'use server';

import { redirect } from 'next/navigation';
import { workspaceCommand as runWorkspaceCommand } from './mutations';

export async function workspaceCommand(...args: Parameters<typeof runWorkspaceCommand>) {
  redirect(await runWorkspaceCommand(...args));
}
