import * as core from '@actions/core'
import { buildBasicAuth, buildBody, sendPost } from './post.js'

/**
 * The main function for the action.
 *
 * @returns {Promise<void>} Resolves when the action is complete.
 */
export async function run() {
  try {
    const credentials = core.getInput('credentials', { required: true })
    core.setSecret(credentials)

    const authorization = buildBasicAuth(credentials)
    core.setSecret(authorization)

    const url = core.getInput('url')
    const body = buildBody(core.getInput('message'))

    core.debug(`Sending POST request to ${url}`)
    core.debug(`Request body: ${JSON.stringify(body)}`)
    const response = await sendPost({ url, authorization, body })
    core.info(`POST ${url} succeeded with status ${response.status}`)
    core.debug(`Response body: ${JSON.stringify(response.json())}`)
  } catch (error) {
    if (error instanceof Error) core.setFailed(error.message)
  }
}
