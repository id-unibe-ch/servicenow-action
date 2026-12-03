/**
 * Builds the predefined JSON payload sent to the endpoint.
 *
 * TODO: Replace this placeholder shape with the structure expected by the
 * target API.
 *
 * @param {string} message Value of the `message` input.
 * @returns {Record<string, unknown>} The request payload.
 */
export function buildBody(message) {
  return {
    message,
    repository: process.env.GITHUB_REPOSITORY ?? '',
    sha: process.env.GITHUB_SHA ?? ''
  }
}

/**
 * Builds the value of an HTTP Basic `Authorization` header.
 *
 * @param {string} credentials Credentials in `user:password` format.
 * @returns {string} The header value, e.g. `Basic dXNlcjpwYXNz`.
 */
export function buildBasicAuth(credentials) {
  if (!credentials || !credentials.includes(':'))
    throw new Error('credentials must be in the format "user:password"')

  return `Basic ${Buffer.from(credentials, 'utf8').toString('base64')}`
}

/**
 * Sends a JSON POST request and throws if the response is not successful.
 *
 * @param {object} options Request options.
 * @param {string} options.url Target URL.
 * @param {string} options.authorization Value of the `Authorization` header.
 * @param {Record<string, unknown>} options.body Payload, serialized as JSON.
 * @returns {Promise<Response>} The fetch response.
 */
export async function sendPost({ url, authorization, body }) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authorization
    },
    body: JSON.stringify(body)
  })

  if (!response.ok)
    throw new Error(
      `Request to ${url} failed with status ${response.status} ${response.statusText}`
    )

  return response
}
