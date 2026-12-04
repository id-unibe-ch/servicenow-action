import * as core from '@actions/core'
import { buildBasicAuth, sendJsonRequest } from './post.js'

/**
 * Updates the actual start or end time of an existing change request.
 *
 * @param {'work_start' | 'work_end'} field ServiceNow field to update.
 * @returns {Promise<void>} Resolves when the update is complete.
 */
export async function runUpdate(field) {
  try {
    const credentials = core.getInput('credentials', { required: true })
    core.setSecret(credentials)
    const authorization = buildBasicAuth(credentials)
    core.setSecret(authorization)

    const sysId = core.getInput('sys_id', { required: true })
    if (!/^[0-9a-f]{32}$/i.test(sysId))
      throw new Error('sys_id must be a 32-character hexadecimal ID')

    const timestamp =
      core.getInput('timestamp') ||
      new Date().toISOString().slice(0, 19).replace('T', ' ')
    if (
      !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(timestamp) ||
      Number.isNaN(Date.parse(`${timestamp.replace(' ', 'T')}Z`)) ||
      new Date(`${timestamp.replace(' ', 'T')}Z`)
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ') !== timestamp
    )
      throw new Error(
        'timestamp must be a valid UTC date in YYYY-MM-DD HH:mm:ss format'
      )

    const url = new URL(
      `/api/now/table/change_request/${sysId}`,
      core.getInput('url')
    ).toString()
    const body = { [field]: timestamp }
    core.debug(`Sending PATCH request to ${url}`)
    core.debug(`Request body: ${JSON.stringify(body)}`)
    const response = await sendJsonRequest({
      url,
      method: 'PATCH',
      authorization,
      body
    })
    core.info(`PATCH ${url} succeeded with status ${response.status}`)
  } catch (error) {
    if (error instanceof Error) core.setFailed(error.message)
  }
}
