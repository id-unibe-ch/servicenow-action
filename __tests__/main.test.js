import { jest } from '@jest/globals'
import * as core from '../__fixtures__/core.js'

jest.unstable_mockModule('@actions/core', () => core)

const { run } = await import('../src/main.js')

const inputs = {
  credentials: 'user:pass',
  url: 'https://example.com/',
  title: 'Update service',
  description: '<p>Details</p>',
  type: 'Normal'
}
const authorization = `Basic ${Buffer.from('user:pass').toString('base64')}`
const ciId = 'e91929418b69435099df4da5d8c059ca'
const competenceCenterId = '910aa67fdbc4185078ed3e48229619c2'
const changeId = 'a91929418b69435099df4da5d8c059ca'
const changeNumber = 'CHG0012345'

describe('main.js', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    core.getInput.mockImplementation((name, options) => {
      const value = inputs[name] ?? ''
      if (options?.required && !value)
        throw new Error(`Input required and not supplied: ${name}`)
      return value
    })
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      statusText: 'Created',
      json: jest.fn().mockResolvedValue({
        result: {
          sys_id: changeId,
          number: changeNumber,
          state: { display_value: 'New', value: '-5' }
        }
      })
    })
  })

  afterEach(() => {
    jest.resetAllMocks()
    global.fetch = originalFetch
  })

  it('POSTs the required change fields and defaults without looking up an absent configuration item', async () => {
    await run()

    expect(global.fetch).toHaveBeenCalledTimes(2)
    const [url, options] = global.fetch.mock.calls[0]
    expect(url).toBe('https://example.com/api/sn_chg_rest/v1/change')
    expect(options.method).toBe('POST')
    expect(options.headers).toEqual({
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: authorization
    })
    expect(JSON.parse(options.body)).toEqual({
      u_description_html: '<p>Details</p>',
      short_description: 'Update service',
      type: 'Normal',
      impact: '3',
      urgency: '3'
    })
    expect(core.setFailed).not.toHaveBeenCalled()
    expect(core.setOutput).toHaveBeenCalledWith('sys_id', changeId)
    expect(core.setOutput).toHaveBeenCalledWith('number', changeNumber)
    expect(core.setOutput).toHaveBeenCalledWith('state', 'New')
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      `https://example.com/api/sn_chg_rest/change/${changeId}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: authorization
        }
      }
    )
    expect(core.debug).toHaveBeenCalledWith(
      `Response body: ${JSON.stringify({
        result: {
          sys_id: changeId,
          number: changeNumber,
          state: { display_value: 'New', value: '-5' }
        }
      })}`
    )
  })

  it('exposes values from a ServiceNow response with display values', async () => {
    const data = {
      result: {
        sys_id: { display_value: changeId, value: changeId },
        number: { display_value: changeNumber, value: changeNumber },
        type: { display_value: 'Normal', value: 'normal' },
        state: { display_value: 'Assess', value: '-4' }
      }
    }
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: jest.fn().mockResolvedValue(data)
    })
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue({
        result: { state: { display_value: 'New', value: '-5' } }
      })
    })

    await run()

    expect(core.setFailed).not.toHaveBeenCalled()
    expect(core.setOutput).toHaveBeenCalledWith('sys_id', changeId)
    expect(core.setOutput).toHaveBeenCalledWith('number', changeNumber)
    expect(core.setOutput).toHaveBeenCalledWith('state', 'New')
    expect(core.debug).toHaveBeenCalledWith(
      `Response body: ${JSON.stringify(data)}`
    )
  })

  it('looks up an exact configuration item name before POSTing its sys_id and the other inputs', async () => {
    core.getInput.mockImplementation(
      (name) =>
        ({
          ...inputs,
          configuration_item: 'GitHub Enterprise [P]',
          competence_center: competenceCenterId,
          impact: '1',
          urgency: '2',
          justification: 'needed',
          implementation_plan: 'deploy',
          risk_impact_analysis: 'low',
          backout_plan: 'revert',
          test_plan: 'smoke'
        })[name] ?? ''
    )
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue({
        result: [
          {
            name: 'GitHub Enterprise [P]',
            sys_id: ciId
          }
        ]
      })
    })

    await run()

    expect(global.fetch).toHaveBeenCalledTimes(3)
    const [lookupUrl, lookupOptions] = global.fetch.mock.calls[0]
    expect(lookupUrl).toBeInstanceOf(URL)
    expect(lookupUrl.pathname).toBe('/api/now/table/cmdb_ci')
    expect(lookupUrl.searchParams.get('sysparm_query')).toBe(
      'name=GitHub Enterprise [P]'
    )
    expect(lookupUrl.searchParams.get('sysparm_fields')).toBe('name,sys_id')
    expect(lookupOptions.headers.Authorization).toBe(authorization)
    expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({
      u_description_html: '<p>Details</p>',
      short_description: 'Update service',
      type: 'Normal',
      cmdb_ci: ciId,
      u_competence_center: competenceCenterId,
      impact: '1',
      urgency: '2',
      justification: 'needed',
      implementation_plan: 'deploy',
      risk_impact_analysis: 'low',
      backout_plan: 'revert',
      test_plan: 'smoke'
    })
  })

  it('passes planned start and end dates through under the ServiceNow field names', async () => {
    core.getInput.mockImplementation(
      (name) =>
        ({
          ...inputs,
          start_date: '2026-12-03 16:00:00',
          end_date: '2026-12-03 17:00:00'
        })[name] ?? ''
    )

    await run()

    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({
      start_date: '2026-12-03 16:00:00',
      end_date: '2026-12-03 17:00:00'
    })
  })

  it('routes templated changes to an encoded path and forces Standard type', async () => {
    core.getInput.mockImplementation(
      (name) =>
        ({
          ...inputs,
          type: 'Normal',
          standard_change_template_id: 'template/one'
        })[name] ?? ''
    )

    await run()

    expect(global.fetch.mock.calls[0][0]).toBe(
      'https://example.com/api/sn_chg_rest/v1/change/standard/template%2Fone'
    )
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({
      type: 'Standard'
    })
    expect(global.fetch.mock.calls[0][1].body).not.toContain(
      'standard_change_template_id'
    )
    expect(core.getInput).not.toHaveBeenCalledWith('type', expect.anything())
  })

  it('accepts a template without a type input', async () => {
    core.getInput.mockImplementation(
      (name) =>
        ({
          ...inputs,
          type: '',
          standard_change_template_id: 'template-id'
        })[name] ?? ''
    )

    await run()

    expect(core.setFailed).not.toHaveBeenCalled()
    expect(JSON.parse(global.fetch.mock.calls[0][1].body).type).toBe('Standard')
  })

  it('requires type only without a template', async () => {
    core.getInput.mockImplementation((name, options) => {
      const value = name === 'type' ? '' : (inputs[name] ?? '')
      if (options?.required && !value)
        throw new Error(`Input required and not supplied: ${name}`)
      return value
    })

    await run()

    expect(core.setFailed).toHaveBeenCalledWith(
      'Input required and not supplied: type'
    )
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it.each([
    [{ result: [] }, 'Expected one configuration item named "My CI", found 0'],
    [
      { result: [{ name: 'Other', sys_id: ciId }] },
      'Expected one configuration item named "My CI", found 0'
    ],
    [
      {
        result: [
          { name: 'My CI', sys_id: ciId },
          { name: 'My CI', sys_id: ciId }
        ]
      },
      'Expected one configuration item named "My CI", found 2'
    ],
    [{ unexpected: [] }, 'Invalid configuration item lookup response'],
    [
      { result: [{ name: 'My CI', sys_id: 'invalid' }] },
      'Invalid sys_id for configuration item "My CI"'
    ]
  ])('fails without POST for an invalid lookup result', async (data, error) => {
    core.getInput.mockImplementation(
      (name) => ({ ...inputs, configuration_item: 'My CI' })[name] ?? ''
    )
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue(data)
    })

    await run()

    expect(core.setFailed).toHaveBeenCalledWith(error)
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('fails without POST on a lookup HTTP error', async () => {
    core.getInput.mockImplementation(
      (name) => ({ ...inputs, configuration_item: 'My CI' })[name] ?? ''
    )
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized'
    })

    await run()

    expect(core.setFailed.mock.calls[0][0]).toContain(
      'failed with status 401 Unauthorized'
    )
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('fails when the POST response is not successful', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Server Error'
    })

    await run()

    expect(core.setFailed).toHaveBeenCalledWith(
      'Request to https://example.com/api/sn_chg_rest/v1/change failed with status 500 Server Error'
    )
    expect(core.setOutput).not.toHaveBeenCalled()
  })

  it('fails without outputs when the state readback is invalid', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: jest.fn().mockResolvedValue({
        result: { sys_id: changeId, number: changeNumber }
      })
    })
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue({ result: { state: '-5' } })
    })

    await run()

    expect(core.setFailed).toHaveBeenCalledWith(
      'Invalid current state response'
    )
    expect(core.setOutput).not.toHaveBeenCalled()
  })

  it.each([
    [{ result: {} }, 'Invalid sys_id in change request response'],
    [
      { result: { sys_id: 'invalid', number: changeNumber } },
      'Invalid sys_id in change request response'
    ],
    [
      { result: { sys_id: changeId, number: '' } },
      'Invalid number in change request response'
    ],
    [
      {
        result: {
          sys_id: { display_value: changeId, value: '' },
          number: { display_value: changeNumber, value: changeNumber }
        }
      },
      'Invalid sys_id in change request response'
    ],
    [
      {
        result: {
          sys_id: { display_value: changeId, value: changeId },
          number: { display_value: changeNumber, value: '' }
        }
      },
      'Invalid number in change request response'
    ],
    [null, 'Invalid sys_id in change request response']
  ])(
    'fails without outputs for an invalid POST response',
    async (data, error) => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: jest.fn().mockResolvedValue(data)
      })

      await run()

      expect(core.setFailed).toHaveBeenCalledWith(error)
      expect(core.setOutput).not.toHaveBeenCalled()
    }
  )

  it('masks credentials and the encoded header', async () => {
    await run()

    expect(core.setSecret).toHaveBeenCalledWith('user:pass')
    expect(core.setSecret).toHaveBeenCalledWith(authorization)
    expect(core.debug.mock.calls.flat().join(' ')).not.toContain('user:pass')
  })

  it('fails before any HTTP request for invalid credentials', async () => {
    core.getInput.mockImplementation((name) =>
      name === 'credentials' ? 'no-colon' : inputs[name]
    )

    await run()

    expect(core.setFailed).toHaveBeenCalledWith(
      'credentials must be in the format "user:password"'
    )
    expect(global.fetch).not.toHaveBeenCalled()
  })
})
