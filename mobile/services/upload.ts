import { API_CONFIGURED, API_URL } from '@/constants/config';
import { ApiError, getToken } from './api';

/** Uploads a file with real progress (fetch cannot report upload progress in React Native, XHR can). */
export function uploadPdf<T>(path: string, file: { uri: string; name: string; mimeType?: string }, onProgress: (pct: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    if (!API_CONFIGURED) return reject(new ApiError(0, 'The app is not connected to a server yet.', 'NOT_CONFIGURED'));
    const form = new FormData();
    form.append('file', { uri: file.uri, name: file.name, type: file.mimeType ?? 'application/pdf' } as any);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}${path}`);
    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.timeout = 120000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let data: any = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data as T);
      reject(new ApiError(xhr.status, data?.error?.message ?? 'The upload failed. Please try again.', data?.error?.code));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Could not reach the server. Check your internet connection.', 'NETWORK'));
    xhr.ontimeout = () => reject(new ApiError(0, 'The upload took too long. Try a smaller file or a better connection.', 'TIMEOUT'));
    xhr.send(form);
  });
}
