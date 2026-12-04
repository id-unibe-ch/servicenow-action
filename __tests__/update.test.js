import { jest } from '@jest/globals'
import * as core from '../__fixtures__/core.js'

jest.unstable_mockModule('@actions/core', () => core)

const { runUpdate } = await import('../src/update.js')
const changeId = 'a91929418b69435099df4da5d8c059ca'
const authorization = `Basic ${Buffer.from('user:pass').toString('base64')}`
const inputs = {
  credentials: 'user:pass',
  url: 'https://example.com/',
  sys_id: changeId
}

describe('update.js', () => {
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
      status: 200
    })
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.resetAllMocks()
    global.fetch = originalFetch
  })

  it.each(['work_start', 'work_end'])(
    'PATCHes only %s with a supplied UTC timestamp',
    async (field) => {
      core.getInput.mockImplementation(
        (name) => ({ ...inputs, timestamp: '2026-12-04 08:15:30' })[name] ?? ''
      )

      await runUpdate(field)

      expect(global.fetch).toHaveBeenCalledTimes(1)
      expect(global.fetch).toHaveBeenCalledWith(
        `https://example.com/api/now/table/change_request/${changeId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: authorization
          },
          body: JSON.stringify({ [field]: '2026-12-04 08:15:30' })
        }
      )
      expect(core.setSecret).toHaveBeenCalledWith('user:pass')
      expect(core.setSecret).toHaveBeenCalledWith(authorization)
      expect(core.setFailed).not.toHaveBeenCalled()
    }
  )

  it.each(['work_start', 'work_end'])(
    'uses the current UTC time for %s when timestamp is omitted',
    async (field) => {
      jest.useFakeTimers().setSystemTime(new Date('2026-12-04T08:15:30Z'))

      await runUpdate(field)

      expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
        [field]: '2026-12-04 08:15:30'
      })
    }
  )

  it.each(['', 'not-an-id', 'a91929418b69435099df4da5d8c059ca/other'])(
    'rejects a missing or invalid sys_id before PATCH',
    async (sys_id) => {
      core.getInput.mockImplementation((name, options) => {
        const value = name === 'sys_id' ? sys_id : (inputs[name] ?? '')
        if (options?.required && !value)
          throw new Error(`Input required and not supplied: ${name}`)
        return value
      })

      await runUpdate('work_start')

      expect(core.setFailed).toHaveBeenCalled()
      expect(global.fetch).not.toHaveBeenCalled()
    }
  )

  it.each([
    '2026-02-30 08:15:30',
    '2026-12-04T08:15:30Z',
    '2026-12-04 25:15:30'
  ])('rejects invalid timestamp %s before PATCH', async (timestamp) => {
    core.getInput.mockImplementation(
      (name) => ({ ...inputs, timestamp })[name] ?? ''
    )

    await runUpdate('work_end')

    expect(core.setFailed).toHaveBeenCalledWith(
      'timestamp must be a valid UTC date in YYYY-MM-DD HH:mm:ss format'
    )
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('fails on a non-2xx response', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden'
    })

    await runUpdate('work_end')

    expect(core.setFailed).toHaveBeenCalledWith(
      `Request to https://example.com/api/now/table/change_request/${changeId} failed with status 403 Forbidden`
    )
  })

  it('fails before PATCH for invalid credentials', async () => {
    core.getInput.mockImplementation((name) =>
      name === 'credentials' ? 'no-colon' : inputs[name]
    )

    await runUpdate('work_start')

    expect(core.setFailed).toHaveBeenCalledWith(
      'credentials must be in the format "user:password"'
    )
    expect(global.fetch).not.toHaveBeenCalled()
  })
})
