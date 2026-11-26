// Register, Admin, BookGig and Bookings were written in the axios style:
//   const { data } = await api.get('/bookings');   // data is the whole reply: { success, data }
//   catch (err) { setError(err.response?.data?.message) }
// This adapter gives those pages that shape on top of client.js, so every page still shares the
// same token handling, sign-out on 401 and safe error messages. New pages should use client.js
// directly: import { api } from '../api/client.js'.
import { api as client, ApiError } from './client.js';

function asAxiosResponse(promise) {
  return promise.then(
    (body) => ({ data: body }),
    (error) => {
      if (error instanceof ApiError) {
        error.response = {
          status: error.status,
          data: { success: false, message: error.message, error: { code: error.code }, errors: error.fieldErrors },
        };
      }
      throw error;
    },
  );
}

export const api = {
  get: (path) => asAxiosResponse(client.get(path, { raw: true })),
  post: (path, body) => asAxiosResponse(client.post(path, body, { raw: true })),
  patch: (path, body) => asAxiosResponse(client.patch(path, body, { raw: true })),
  delete: (path) => asAxiosResponse(client.del(path, { raw: true })),
};
