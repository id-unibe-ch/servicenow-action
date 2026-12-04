import * as core from '@actions/core'
import { buildBasicAuth, readCurrentState, sendJsonRequest } from './post.js'

/**
 * Transitions an existing change request to a server-available state.
 *
 * @returns {Promise<void>} Resolves when the transition is complete.
 */
export async function runTransition() {
  try {
    const credentials = core.getInput('credentials', { required: true })
    core.setSecret(credentials)
    const authorization = buildBasicAuth(credentials)
    core.setSecret(authorization)

    const sysId = core.getInput('sys_id', { required: true })
    if (!/^[0-9a-f]{32}$/i.test(sysId))
      throw new Error('sys_id must be a 32-character hexadecimal ID')

    const state = core.getInput('state', { required: true }).trim()
    const instanceUrl = core.getInput('url')
    const nextStatesUrl = new URL(
      `/api/sn_chg_rest/change/${sysId}/nextstates`,
      instanceUrl
    ).toString()

    core.debug(`Sending GET request to ${nextStatesUrl}`)
    const statesResponse = await sendJsonRequest({
      url: nextStatesUrl,
      method: 'GET',
      authorization
    })
    const data = await statesResponse.json()
    const result = data?.result
    if (
      !Array.isArray(result?.available_states) ||
      typeof result?.state_label !== 'object' ||
      result.state_label === null ||
      Array.isArray(result.state_label) ||
      !result.available_states.every(
        (value) =>
          typeof value === 'string' &&
          typeof result.state_label[value] === 'string' &&
          result.state_label[value].trim()
      )
    )
      throw new Error('Invalid available states response')

    const availableLabels = result.available_states.map((value) =>
      result.state_label[value].trim()
    )
    const availableState = availableLabels.some(
      (label) => label.toLowerCase() === state.toLowerCase()
    )
    if (!availableState)
      throw new Error(
        `State "${state}" is not available for change request ${sysId}. ` +
          (availableLabels.length
            ? `Available transitions: ${availableLabels.join(', ')}`
            : 'No transitions are currently available.')
      )

    const url = new URL(
      `/api/sn_chg_rest/change/${sysId}`,
      instanceUrl
    ).toString()
    const body = { state: state.toLowerCase() }
    core.debug(`Sending PATCH request to ${url}`)
    core.debug(`Request body: ${JSON.stringify(body)}`)
    const response = await sendJsonRequest({
      url,
      method: 'PATCH',
      authorization,
      body
    })
    core.info(`PATCH ${url} succeeded with status ${response.status}`)
    const currentState = await readCurrentState(url, authorization)
    core.setOutput('state', currentState)
  } catch (error) {
    if (error instanceof Error) core.setFailed(error.message)
  }
}
