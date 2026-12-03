/**
 * Unit tests for the action's main functionality, src/main.js
 */
import { jest } from '@jest/globals'
import * as core from '../__fixtures__/core.js'

jest.unstable_mockModule('@actions/core', () => core)

const { run } = await import('../src/main.js')

const inputs = {
  credentials: 'user:pass',
  url: 'https://example.com/api/endpoint',
  message: 'hello'
}

describe('main.js', () => {
  const originalFetch = global.fetch
  const originalEnv = { ...process.env }

  beforeEach(() => {
    core.getInput.mockImplementation((name) => inputs[name] ?? '')
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK'
    })
    process.env.GITHUB_REPOSITORY = 'my-org/my-repo'
    process.env.GITHUB_SHA = 'abc123'
  })

  afterEach(() => {
    jest.resetAllMocks()
    global.fetch = originalFetch
    process.env = { ...originalEnv }
  })

  it('Sends an authenticated POST request with the JSON body', async () => {
    await run()

    expect(global.fetch).toHaveBeenCalledTimes(1)
    const [url, options] = global.fetch.mock.calls[0]
    expect(url).toBe(inputs.url)
    expect(options.method).toBe('POST')
    expect(options.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from('user:pass').toString('base64')}`
    })
    expect(JSON.parse(options.body)).toEqual({
      message: 'hello',
      repository: 'my-org/my-repo',
      sha: 'abc123'
    })
    expect(core.setFailed).not.toHaveBeenCalled()
  })

  it('Masks the credentials and the encoded header', async () => {
    await run()

    expect(core.setSecret).toHaveBeenCalledWith('user:pass')
    expect(core.setSecret).toHaveBeenCalledWith(
      `Basic ${Buffer.from('user:pass').toString('base64')}`
    )
  })

  it('Logs the endpoint and JSON request body for step debugging', async () => {
    await run()

    expect(core.debug).toHaveBeenCalledWith(
      `Sending POST request to ${inputs.url}`
    )
    expect(core.debug).toHaveBeenCalledWith(
      'Request body: {"message":"hello","repository":"my-org/my-repo","sha":"abc123"}'
    )
    expect(core.debug.mock.calls.flat().join(' ')).not.toContain('user:pass')
  })

  it('Uses empty strings when GitHub context variables are missing', async () => {
    delete process.env.GITHUB_REPOSITORY
    delete process.env.GITHUB_SHA

    await run()

    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
      message: 'hello',
      repository: '',
      sha: ''
    })
  })

  it('Fails when the response is not successful', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized'
    })

    await run()

    expect(core.setFailed).toHaveBeenCalledWith(
      `Request to ${inputs.url} failed with status 401 Unauthorized`
    )
  })

  it('Fails when the request throws', async () => {
    global.fetch.mockRejectedValueOnce(new Error('network down'))

    await run()

    expect(core.setFailed).toHaveBeenCalledWith('network down')
  })

  it('Fails when the credentials input is missing', async () => {
    core.getInput.mockImplementation((name, options) => {
      if (name === 'credentials' && options?.required)
        throw new Error('Input required and not supplied: credentials')
      return inputs[name]
    })

    await run()

    expect(core.setFailed).toHaveBeenCalledWith(
      'Input required and not supplied: credentials'
    )
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('Fails when the credentials are malformed', async () => {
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
