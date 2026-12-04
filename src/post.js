/**
 * Builds the change-request payload.
 *
 * @param {object} inputs Change-request inputs with a resolved configuration item.
 * @returns {Record<string, unknown>} The request payload.
 */
export function buildBody({
  title,
  description,
  type,
  cmdb_ci,
  competence_center,
  impact,
  urgency,
  justification,
  implementation_plan,
  risk_impact_analysis,
  backout_plan,
  test_plan,
  start_date,
  end_date
}) {
  return {
    u_description_html: description,
    short_description: title,
    type,
    ...Object.fromEntries(
      Object.entries({
        cmdb_ci,
        u_competence_center: competence_center,
        impact,
        urgency,
        justification,
        implementation_plan,
        risk_impact_analysis,
        backout_plan,
        test_plan,
        start_date,
        end_date
      }).filter(([, value]) => value !== '')
    )
  }
}

/**
 * Resolves an exact configuration item name to its ServiceNow sys_id.
 *
 * ServiceNow derives the assignment group from the configuration item, so only
 * the configuration item needs to be resolved.
 *
 * @param {string} url ServiceNow instance URL.
 * @param {string} authorization Basic authorization header.
 * @param {string} name Exact configuration item name.
 * @returns {Promise<string>} Matching configuration item sys_id.
 */
export async function lookupConfigurationItem(url, authorization, name) {
  const endpoint = new URL('/api/now/table/cmdb_ci', url)
  endpoint.searchParams.set('sysparm_query', `name=${name}`)
  endpoint.searchParams.set('sysparm_fields', 'name,sys_id')
  endpoint.searchParams.set('sysparm_limit', '2')

  const response = await fetch(endpoint, {
    headers: { Authorization: authorization, Accept: 'application/json' }
  })
  if (!response.ok)
    throw new Error(
      `Request to ${endpoint} failed with status ${response.status} ${response.statusText}`
    )

  const data = await response.json()
  if (!Array.isArray(data?.result))
    throw new Error('Invalid configuration item lookup response')

  const matches = data.result.filter((item) => item?.name === name)
  if (matches.length !== 1)
    throw new Error(
      `Expected one configuration item named "${name}", found ${matches.length}`
    )
  if (!/^[0-9a-f]{32}$/i.test(matches[0].sys_id))
    throw new Error(`Invalid sys_id for configuration item "${name}"`)

  return matches[0].sys_id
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
 * Sends a JSON request and throws if the response is not successful.
 *
 * @param {object} options Request options.
 * @param {string} options.url Target URL.
 * @param {string} options.method HTTP method.
 * @param {string} options.authorization Value of the `Authorization` header.
 * @param {Record<string, unknown>} [options.body] Optional payload, serialized as JSON.
 * @returns {Promise<Response>} The fetch response.
 */
export async function sendJsonRequest({ url, method, authorization, body }) {
  const request = {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: authorization
    }
  }
  if (body !== undefined) request.body = JSON.stringify(body)

  const response = await fetch(url, request)

  if (!response.ok)
    throw new Error(
      `Request to ${url} failed with status ${response.status} ${response.statusText}`
    )

  return response
}

/**
 * Reads a change request's current state label.
 *
 * @param {string} url Change-request endpoint URL.
 * @param {string} authorization Value of the `Authorization` header.
 * @returns {Promise<string>} Current state display name.
 */
export async function readCurrentState(url, authorization) {
  const response = await sendJsonRequest({
    url,
    method: 'GET',
    authorization
  })
  const data = await response.json()
  const state = data?.result?.state
  const stateName = typeof state === 'string' ? state : state?.display_value
  if (
    typeof stateName !== 'string' ||
    !stateName.trim() ||
    /^-?\d+$/.test(stateName.trim())
  )
    throw new Error('Invalid current state response')

  return stateName.trim()
}
