import * as core from '@actions/core'
import {
  buildBasicAuth,
  buildBody,
  lookupConfigurationItem,
  readCurrentState,
  sendJsonRequest
} from './post.js'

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

    const instanceUrl = core.getInput('url')
    const templateId = core.getInput('standard_change_template_id')
    const endpoint = templateId
      ? `/api/sn_chg_rest/v1/change/standard/${encodeURIComponent(templateId)}`
      : '/api/sn_chg_rest/v1/change'
    const url = new URL(endpoint, instanceUrl).toString()
    const title = core.getInput('title', { required: true })
    const description = core.getInput('description', { required: true })
    const type = templateId
      ? 'Standard'
      : core.getInput('type', { required: true })
    const ciName = core.getInput('configuration_item')

    let cmdb_ci = ''
    if (ciName) {
      core.debug(`Lookup CI item ${ciName}`)
      cmdb_ci = await lookupConfigurationItem(
        instanceUrl,
        authorization,
        ciName
      )
    }

    const body = buildBody({
      title,
      description,
      type,
      cmdb_ci,
      competence_center: core.getInput('competence_center'),
      impact: core.getInput('impact') || '3',
      urgency: core.getInput('urgency') || '3',
      justification: core.getInput('justification'),
      implementation_plan: core.getInput('implementation_plan'),
      risk_impact_analysis: core.getInput('risk_impact_analysis'),
      backout_plan: core.getInput('backout_plan'),
      test_plan: core.getInput('test_plan'),
      start_date: core.getInput('start_date'),
      end_date: core.getInput('end_date')
    })

    core.debug(`Sending POST request to ${url}`)
    core.debug(`Request body: ${JSON.stringify(body)}`)
    const response = await sendJsonRequest({
      url,
      method: 'POST',
      authorization,
      body
    })
    core.info(`POST ${url} succeeded with status ${response.status}`)
    const data = await response.json()
    core.debug(`Response body: ${JSON.stringify(data)}`)
    const sys_id = data?.result?.sys_id?.value ?? data?.result?.sys_id
    const number = data?.result?.number?.value ?? data?.result?.number
    if (typeof sys_id !== 'string' || !/^[0-9a-f]{32}$/i.test(sys_id))
      throw new Error('Invalid sys_id in change request response')
    if (typeof number !== 'string' || !number.trim())
      throw new Error('Invalid number in change request response')

    const changeUrl = new URL(
      `/api/sn_chg_rest/change/${sys_id}`,
      instanceUrl
    ).toString()
    const state = await readCurrentState(changeUrl, authorization)

    core.setOutput('sys_id', sys_id)
    core.setOutput('number', number)
    core.setOutput('state', state)
  } catch (error) {
    if (error instanceof Error) core.setFailed(error.message)
  }
}
