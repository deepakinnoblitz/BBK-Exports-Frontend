import { frappeRequest, getAuthHeaders } from 'src/utils/csrf';
import { handleFrappeError } from 'src/utils/api-error-handler';

import { fetchFrappeList } from './hr-management';

export interface BiometricSettingsData {
  enabled: number;
  api_base_url?: string;
  api_key?: string;
  auto_sync_enabled: number;
  sync_mode: 'Manual Only' | 'Interval in Minutes' | 'Specific Times Daily';
  sync_interval_minutes: number;
  daily_sync_times?: string;
  overlap_minutes?: number;
  auto_reconciliation_enabled: number;
  last_successful_sync?: string | null;
  last_sync_from?: string | null;
  last_sync_to?: string | null;
  last_sync_status?: string;
  last_error_message?: string | null;
}

export interface BiometricStatus {
  enabled: number;
  auto_sync_enabled: number;
  sync_mode: string;
  sync_interval_minutes: number;
  daily_sync_times?: string;
  last_successful_sync?: string | null;
  last_sync_status: string;
  last_error_message?: string | null;
  total_logs: number;
  pending_logs: number;
  error_logs: number;
  devices_count: number;
  recent_syncs: any[];
}

export async function getBiometricSettings(): Promise<BiometricSettingsData | null> {
  try {
    const res = await frappeRequest('/api/method/frappe.client.get?doctype=Biometric Settings&name=Biometric Settings');
    if (!res.ok) {
      const err = await res.json();
      throw new Error(handleFrappeError(err, 'Failed to fetch Biometric Settings'));
    }
    const data = await res.json();
    return data.message;
  } catch (error) {
    console.error('Failed to fetch Biometric Settings:', error);
    return null;
  }
}

export async function updateBiometricSettings(data: Partial<BiometricSettingsData>): Promise<any> {
  const headers = await getAuthHeaders();
  const res = await frappeRequest('/api/method/frappe.client.set_value', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      doctype: 'Biometric Settings',
      name: 'Biometric Settings',
      fieldname: data,
    }),
  });

  const json = await res.json();
  if (!res.ok) throw new Error(handleFrappeError(json, 'Failed to update Biometric Settings'));
  return json.message;
}

export async function getBiometricStatus(): Promise<BiometricStatus> {
  const res = await frappeRequest('/api/method/company.company.biometric.biometric_sync.get_biometric_status');
  const json = await res.json();
  if (!res.ok) throw new Error(handleFrappeError(json, 'Failed to fetch Biometric Status'));
  return json.message;
}

export type BatchedSyncProgress = {
  current: number;
  total: number;
  label: string;
  totals: {
    status: string;
    records_received: number;
    records_created: number;
    duplicates_skipped: number;
    processed_punches: number;
    errors: number;
  };
};

export function buildSyncBatches(
  fromDate?: string,
  toDate?: string
): Array<{ from: string; to: string; label: string }> {
  if (!fromDate && !toDate) {
    return [{ from: '', to: '', label: 'Default' }];
  }

  const startStr = (fromDate || toDate || '').trim();
  const endStr = (toDate || fromDate || '').trim();

  const startDateOnly = startStr.slice(0, 10);
  const endDateOnly = endStr.slice(0, 10);

  const startMs = Date.parse(`${startDateOnly}T00:00:00Z`);
  const endMs = Date.parse(`${endDateOnly}T00:00:00Z`);

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || startMs >= endMs) {
    return [{ from: startStr, to: endStr, label: startDateOnly || 'Sync' }];
  }

  const batches: Array<{ from: string; to: string; label: string }> = [];
  const oneDayMs = 24 * 60 * 60 * 1000;

  for (let ms = startMs; ms <= endMs; ms += oneDayMs) {
    const dayStr = new Date(ms).toISOString().slice(0, 10);
    const isFirst = ms === startMs;
    const isLast = ms === endMs;
    const batchFrom = isFirst && startStr.length > 10 ? startStr : dayStr;
    const batchTo = isLast && endStr.length > 10 ? endStr : dayStr;
    batches.push({ from: batchFrom, to: batchTo, label: dayStr });
  }

  return batches;
}

export async function runBatchedManualSync(
  fromDate?: string,
  toDate?: string,
  options?: {
    onProgress?: (progress: BatchedSyncProgress) => void;
    shouldCancel?: () => boolean;
  }
): Promise<{
  status: string;
  records_received: number;
  records_created: number;
  duplicates_skipped: number;
  processed_punches: number;
  errors: number;
  cancelled: boolean;
  completed_batches: number;
  total_batches: number;
}> {
  const batches = buildSyncBatches(fromDate, toDate);
  const totals = {
    status: 'success',
    records_received: 0,
    records_created: 0,
    duplicates_skipped: 0,
    processed_punches: 0,
    errors: 0,
  };

  let completedBatches = 0;
  let cancelled = false;

  for (let i = 0; i < batches.length; i += 1) {
    if (options?.shouldCancel?.()) {
      cancelled = true;
      break;
    }

    const batch = batches[i];
    options?.onProgress?.({
      current: i + 1,
      total: batches.length,
      label: batch.label,
      totals: { ...totals },
    });

    const res = await triggerManualSync(batch.from || undefined, batch.to || undefined);
    totals.records_received += Number(res?.records_received || 0);
    totals.records_created += Number(res?.records_created || 0);
    totals.duplicates_skipped += Number(res?.duplicates_skipped || 0);
    totals.processed_punches += Number(res?.processed_punches || 0);
    totals.errors += Number(res?.errors || 0);
    completedBatches += 1;
  }

  return {
    ...totals,
    cancelled,
    completed_batches: completedBatches,
    total_batches: batches.length,
  };
}

export async function triggerManualSync(fromDate?: string, toDate?: string): Promise<any> {
  const headers = await getAuthHeaders();
  const params: Record<string, any> = {};
  if (fromDate) params.from_date = fromDate;
  if (toDate) params.to_date = toDate;

  const res = await frappeRequest('/api/method/company.company.biometric.biometric_sync.trigger_manual_sync', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const json = await res.json();
  if (!res.ok) throw new Error(handleFrappeError(json, 'Manual biometric sync failed'));
  return json.message;
}

export async function testBiometricConnection(): Promise<{ status: string; message: string }> {
  const headers = await getAuthHeaders();
  const res = await frappeRequest('/api/method/company.company.biometric.biometric_sync.test_connection', {
    method: 'POST',
    headers,
  });

  const json = await res.json();
  if (!res.ok) throw new Error(handleFrappeError(json, 'Failed to test SmartOffice connection'));
  return json.message;
}

export async function reprocessUnmappedLogs(): Promise<any> {
  const headers = await getAuthHeaders();
  const res = await frappeRequest('/api/method/company.company.biometric.biometric_sync.reprocess_unmapped_logs', {
    method: 'POST',
    headers,
  });

  const json = await res.json();
  if (!res.ok) throw new Error(handleFrappeError(json, 'Failed to reprocess unmapped logs'));
  return json.message;
}

export function fetchBiometricLogs(params: any) {
  return fetchFrappeList('Biometric Log', params);
}

export function fetchBiometricDevices(params?: any) {
  return fetchFrappeList('Biometric Device', params || { limit_page_length: 100 });
}

export function fetchAttendanceSyncLogs(params: any) {
  return fetchFrappeList('Attendance Sync Log', params);
}
