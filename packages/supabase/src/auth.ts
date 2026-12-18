import type { SupabaseClient } from '@supabase/supabase-js';
import type { ApiResult, Profile, UserRole } from '@mediconnect/shared-types';
import { getErrorMessage } from '@mediconnect/shared-utils';
import { SUPABASE_NOT_CONFIGURED_ERROR } from './client';

export interface SignInInput {
  email: string;
  password: string;
}

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  role: Exclude<UserRole, 'admin' | 'super_admin'>;
  phone?: string;
  emailRedirectTo?: string;
}

export function isSuperAdminRole(role?: string | null): boolean {
  return role === 'super_admin';
}

export async function signIn(
  client: SupabaseClient | null,
  input: SignInInput
): Promise<ApiResult<{ userId: string; email: string }>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });

  if (error || !data.user) {
    return {
      data: null,
      error: getErrorMessage(error, 'Invalid email or password.'),
    };
  }

  return {
    data: {
      userId: data.user.id,
      email: data.user.email ?? input.email.trim(),
    },
    error: null,
  };
}

export async function signUp(
  client: SupabaseClient | null,
  input: SignUpInput
): Promise<
  ApiResult<{
    userId: string;
    email: string;
    needsEmailConfirmation: boolean;
  }>
> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const { data, error } = await client.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        role: input.role,
        phone: input.phone?.trim() || null,
      },
      emailRedirectTo: input.emailRedirectTo,
    },
  });

  if (error || !data.user) {
    return {
      data: null,
      error: getErrorMessage(error, 'Unable to create account.'),
    };
  }

  return {
    data: {
      userId: data.user.id,
      email: data.user.email ?? input.email.trim(),
      needsEmailConfirmation: !data.session,
    },
    error: null,
  };
}

export interface GoogleSignInOptions {
  redirectTo?: string;
}

export async function signInWithGoogle(
  client: SupabaseClient | null,
  options?: GoogleSignInOptions
): Promise<ApiResult<{ url: string }>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: options?.redirectTo,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
  });

  if (error || !data?.url) {
    return {
      data: null,
      error: getErrorMessage(error, 'Unable to start Google sign-in.'),
    };
  }

  return { data: { url: data.url }, error: null };
}

export async function requestPasswordReset(
  client: SupabaseClient | null,
  email: string,
  redirectTo?: string
): Promise<ApiResult<null>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });

  if (error) {
    return {
      data: null,
      error: getErrorMessage(error, 'Unable to send password reset email.'),
    };
  }

  return { data: null, error: null };
}

export async function updatePassword(
  client: SupabaseClient | null,
  newPassword: string
): Promise<ApiResult<null>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const { error } = await client.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return {
      data: null,
      error: getErrorMessage(error, 'Unable to update password.'),
    };
  }

  return { data: null, error: null };
}

export async function signOut(
  client: SupabaseClient | null
): Promise<ApiResult<null>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const { error } = await client.auth.signOut();
  if (error) {
    return { data: null, error: getErrorMessage(error, 'Sign out failed.') };
  }

  return { data: null, error: null };
}

export async function getCurrentProfile(
  client: SupabaseClient | null
): Promise<ApiResult<Profile | null>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();

  if (userError) {
    return {
      data: null,
      error: getErrorMessage(userError, 'Failed to load authenticated user.'),
    };
  }

  if (!user) {
    return { data: null, error: null };
  }

  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle<Profile>();

  if (error) {
    return {
      data: null,
      error: getErrorMessage(error, 'Failed to load user profile.'),
    };
  }

  return { data: data ?? null, error: null };
}
