import { jest } from '@jest/globals'
import * as core from '../__fixtures__/core.js'

jest.unstable_mockModule('@actions/core', () => core)

const { runTransition } = await import('../src/transition.js')
const changeId = 'a91929418b69435099df4da5d8c059ca'
const authorization = `Basic ${Buffer.from('user:pass').toString('base64')}`
const inputs = {
  credentials: 'user:pass',
  url: 'https://example.com/',
  sys_id: changeId,
  state: 'Assess'
}

describe('transition.js', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    core.getInput.mockImplementation((name, options) => {
      const value = inputs[name] ?? ''
      if (options?.required && !value)
        throw new Error(`Input required and not supplied: ${name}`)
      return value
    })
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({
          result: {
            available_states: ['-5', '-4'],
            state_label: { '-5': 'New', '-4': 'Assess' }
          }
        })
      })
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          result: { state: { display_value: 'Review', value: '-4' } }
        })
      })
  })

  afterEach(() => {
    jest.resetAllMocks()
    global.fetch = originalFetch
  })

  it('checks available state labels before PATCHing the requested state', async () => {
    await runTransition()

    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      `https://example.com/api/sn_chg_rest/change/${changeId}/nextstates`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: authorization
        }
      }
    )
    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      `https://example.com/api/sn_chg_rest/change/${changeId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: authorization
        },
        body: JSON.stringify({ state: 'assess' })
      }
    )
    expect(global.fetch).toHaveBeenNthCalledWith(
      3,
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
    expect(core.setOutput).toHaveBeenCalledWith('state', 'Review')
    expect(core.setSecret).toHaveBeenCalledWith('user:pass')
    expect(core.setSecret).toHaveBeenCalledWith(authorization)
    expect(core.setFailed).not.toHaveBeenCalled()
  })

  it.each([
    [
      'Standard',
      ['-5', '-3'],
      { '-5': 'New', '-3': 'Schedule' },
      'New, Schedule'
    ],
    ['Normal', ['-5', '-4'], { '-5': 'New', '-4': 'Assess' }, 'New, Assess']
  ])(
    'reports available %s transitions without PATCHing',
    async (type, available_states, state_label, labels) => {
      core.getInput.mockImplementation(
        (name) => ({ ...inputs, state: 'Closed' })[name] ?? ''
      )
      global.fetch.mockReset().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({
          result: { available_states, state_label }
        })
      })

      await runTransition()

      expect(core.setFailed).toHaveBeenCalledWith(
        `State "Closed" is not available for change request ${changeId}. Available transitions: ${labels}`
      )
      expect(global.fetch).toHaveBeenCalledTimes(1)
    }
  )

  it('reports when no transitions are available without PATCHing', async () => {
    core.getInput.mockImplementation(
      (name) => ({ ...inputs, state: 'Closed' })[name] ?? ''
    )
    global.fetch.mockReset().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        result: { available_states: [], state_label: {} }
      })
    })

    await runTransition()

    expect(core.setFailed).toHaveBeenCalledWith(
      `State "Closed" is not available for change request ${changeId}. No transitions are currently available.`
    )
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    { available_states: [] },
    { available_states: ['-4'], state_label: {} },
    { available_states: ['-4'], state_label: { '-4': ' ' } }
  ])(
    'rejects an invalid available-states response without PATCHing',
    async (result) => {
      global.fetch.mockReset().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({ result })
      })

      await runTransition()

      expect(core.setFailed).toHaveBeenCalledWith(
        'Invalid available states response'
      )
      expect(global.fetch).toHaveBeenCalledTimes(1)
    }
  )

  it.each(['', 'not-an-id', 'a91929418b69435099df4da5d8c059ca/other'])(
    'rejects a missing or invalid sys_id before making requests',
    async (sys_id) => {
      core.getInput.mockImplementation((name, options) => {
        const value = name === 'sys_id' ? sys_id : (inputs[name] ?? '')
        if (options?.required && !value)
          throw new Error(`Input required and not supplied: ${name}`)
        return value
      })

      await runTransition()

      expect(core.setFailed).toHaveBeenCalled()
      expect(global.fetch).not.toHaveBeenCalled()
    }
  )

  it('fails on a non-2xx available-states response', async () => {
    global.fetch.mockReset().mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden'
    })

    await runTransition()

    expect(core.setFailed).toHaveBeenCalledWith(
      `Request to https://example.com/api/sn_chg_rest/change/${changeId}/nextstates failed with status 403 Forbidden`
    )
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('fails on a non-2xx transition response', async () => {
    global.fetch.mockReset()
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({
          result: {
            available_states: ['-4'],
            state_label: { '-4': 'Assess' }
          }
        })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        statusText: 'Forbidden'
      })

    await runTransition()

    expect(core.setFailed).toHaveBeenCalledWith(
      `Request to https://example.com/api/sn_chg_rest/change/${changeId} failed with status 403 Forbidden`
    )
  })

  it('fails without a state output when the readback has no state label', async () => {
    global.fetch.mockReset()
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          result: {
            available_states: ['-4'],
            state_label: { '-4': 'Assess' }
          }
        })
      })
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ result: { state: '-4' } })
      })

    await runTransition()

    expect(core.setFailed).toHaveBeenCalledWith(
      'Invalid current state response'
    )
    expect(core.setOutput).not.toHaveBeenCalled()
    expect(global.fetch).toHaveBeenCalledTimes(3)
  })

  it('fails without a state output when the readback request fails', async () => {
    global.fetch.mockReset()
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          result: {
            available_states: ['-4'],
            state_label: { '-4': 'Assess' }
          }
        })
      })
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable'
      })

    await runTransition()

    expect(core.setFailed).toHaveBeenCalledWith(
      `Request to https://example.com/api/sn_chg_rest/change/${changeId} failed with status 503 Service Unavailable`
    )
    expect(core.setOutput).not.toHaveBeenCalled()
    expect(global.fetch).toHaveBeenCalledTimes(3)
  })

  it('fails before requests for invalid credentials', async () => {
    core.getInput.mockImplementation((name) =>
      name === 'credentials' ? 'no-colon' : inputs[name]
    )

    await runTransition()

    expect(core.setFailed).toHaveBeenCalledWith(
      'credentials must be in the format "user:password"'
    )
    expect(global.fetch).not.toHaveBeenCalled()
  })
})
