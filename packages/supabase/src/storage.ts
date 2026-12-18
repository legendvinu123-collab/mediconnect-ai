import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ApiResult,
  DoctorDocument,
  DoctorDocumentType,
} from '@mediconnect/shared-types';
import { getErrorMessage, validateDocumentFile } from '@mediconnect/shared-utils';
import { SUPABASE_NOT_CONFIGURED_ERROR } from './client';

export const DOCTOR_DOCUMENTS_BUCKET = 'doctor-documents';

export interface UploadDoctorDocumentInput {
  profileId: string;
  doctorId: string;
  applicationId: string;
  documentType: DoctorDocumentType;
  file: File;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function uploadDoctorDocument(
  client: SupabaseClient | null,
  input: UploadDoctorDocumentInput
): Promise<ApiResult<DoctorDocument>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const validation = validateDocumentFile(input.file);
  if (!validation.valid) {
    return {
      data: null,
      error: validation.error ?? 'Invalid document file.',
    };
  }

  const safeName = sanitizeFileName(input.file.name);
  const storagePath = `${input.profileId}/${input.applicationId}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await client.storage
    .from(DOCTOR_DOCUMENTS_BUCKET)
    .upload(storagePath, input.file, {
      cacheControl: '3600',
      upsert: false,
      contentType: input.file.type || undefined,
    });

  if (uploadError) {
    return {
      data: null,
      error: getErrorMessage(uploadError, 'Failed to upload document.'),
    };
  }

  const { data, error: insertError } = await client
    .from('doctor_documents')
    .insert({
      application_id: input.applicationId,
      doctor_id: input.doctorId,
      profile_id: input.profileId,
      document_type: input.documentType,
      file_name: input.file.name,
      storage_path: storagePath,
      mime_type: input.file.type || null,
      file_size_bytes: input.file.size,
      verified: false,
    })
    .select('*')
    .single<DoctorDocument>();

  if (insertError || !data) {
    return {
      data: null,
      error: getErrorMessage(
        insertError,
        'Document uploaded but failed to save metadata.'
      ),
    };
  }

  return { data, error: null };
}

export async function getDoctorDocumentSignedUrl(
  client: SupabaseClient | null,
  storagePath: string,
  expiresInSeconds = 300
): Promise<ApiResult<string>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const { data, error } = await client.storage
    .from(DOCTOR_DOCUMENTS_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return {
      data: null,
      error: getErrorMessage(error, 'Unable to generate document access URL.'),
    };
  }

  return { data: data.signedUrl, error: null };
}

export async function deleteDoctorDocument(
  client: SupabaseClient | null,
  documentId: string,
  storagePath: string
): Promise<ApiResult<null>> {
  if (!client) {
    return { data: null, error: SUPABASE_NOT_CONFIGURED_ERROR };
  }

  const { error: storageError } = await client.storage
    .from(DOCTOR_DOCUMENTS_BUCKET)
    .remove([storagePath]);

  if (storageError) {
    return {
      data: null,
      error: getErrorMessage(storageError, 'Failed to remove file from storage.'),
    };
  }

  const { error: dbError } = await client
    .from('doctor_documents')
    .delete()
    .eq('id', documentId);

  if (dbError) {
    return {
      data: null,
      error: getErrorMessage(dbError, 'Failed to delete document record.'),
    };
  }

  return { data: null, error: null };
}
