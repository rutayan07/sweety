export class ApiError extends Error {
  constructor(message, errors, status) {
    super(message);
    this.name = 'ApiError';
    this.errors = errors;
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errors =
      data && typeof data === 'object' && data.errors
        ? data.errors
        : { form: 'Something went wrong. Please try again.' };
    const message = Object.values(errors)[0] || 'Request failed';
    throw new ApiError(message, errors, response.status);
  }

  return data;
}

export function errorFields(error) {
  if (error && error.errors && typeof error.errors === 'object') {
    return error.errors;
  }
  return { form: 'Something went wrong. Please try again.' };
}
