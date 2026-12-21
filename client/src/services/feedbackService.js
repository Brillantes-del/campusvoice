export async function submitFeedback(feedback) {
  let response;

  try {
    response = await fetch('/api/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(feedback),
    });
  } catch {
    throw new Error('CampusVoice could not reach the server. Please try again in a moment.');
  }

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(result?.message || 'Your feedback could not be submitted. Please try again.');
  }

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error('The server returned an unexpected response. Please try again.');
  }

  return result;
}
