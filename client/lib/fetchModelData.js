export default async function fetchModel(url) {
  const response = await fetch(url, {
    method: "GET",
    credentials: "same-origin",
  });

  if (!response.ok) {
    let errorMessage = "Request failed";
    try {
      const payload = await response.json();
      errorMessage = payload.error || errorMessage;
    } catch (_err) {
      // Keep default error when non-JSON response is returned.
    }

    const error = new Error(errorMessage);
    error.status = response.status;
    throw error;
  }

  return response.json();
}
