import { beforeEach, describe, expect, it, vi } from 'vitest'
import { wipeCloudData } from './cloudAdmin'

const mocks = vi.hoisted(() => ({
  callableResult: vi.fn(),
  getFunctions: vi.fn(() => ({ region: 'europe-west1' })),
  connectFunctionsEmulator: vi.fn(),
  clearRecordedFailedStatements: vi.fn(),
  ensureAppCheckReady: vi.fn(),
}))

vi.mock('firebase/functions', () => ({
  getFunctions: mocks.getFunctions,
  connectFunctionsEmulator: mocks.connectFunctionsEmulator,
  httpsCallable: (_fns: unknown, name: string) => (payload: unknown) => mocks.callableResult(name, payload),
}))

vi.mock('../firebase/config', () => ({
  getFirebaseApp: () => ({ name: '[DEFAULT]' }),
  ensureAppCheckReady: mocks.ensureAppCheckReady,
}))

vi.mock('../firebase/failedStatements', () => ({
  clearRecordedFailedStatements: mocks.clearRecordedFailedStatements,
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.unstubAllEnvs()
})

describe('cloud cleanup', () => {
  it('requires a successful server response and sends the expected account', async () => {
    mocks.callableResult.mockResolvedValueOnce({ data: { ok: true, authDeleted: true } })
    await wipeCloudData('user-1', { deleteAccount: true })

    expect(mocks.getFunctions).toHaveBeenCalledWith({ name: '[DEFAULT]' }, 'europe-west1')
    expect(mocks.callableResult).toHaveBeenCalledWith('deleteUserAccount', { expectedUid: 'user-1' })
    expect(mocks.clearRecordedFailedStatements).toHaveBeenCalledWith('user-1')
  })

  it('retains Authentication in cloud-data-only mode', async () => {
    mocks.callableResult.mockResolvedValueOnce({ data: { ok: true, authDeleted: false } })
    await wipeCloudData('user-2')
    expect(mocks.callableResult).toHaveBeenCalledWith('wipeUserCloudData', { expectedUid: 'user-2' })
  })

  it('fails closed on missing callable functions or incomplete erasure responses', async () => {
    mocks.callableResult
      .mockRejectedValueOnce({ code: 'functions/not-found' })
      .mockResolvedValueOnce({ data: { ok: true, authDeleted: false } })
    await expect(wipeCloudData('user-3', { deleteAccount: true })).rejects.toThrow('silme servisine ulaşılamadı')
    await expect(wipeCloudData('user-3', { deleteAccount: true })).rejects.toThrow('silme servisine ulaşılamadı')
    expect(mocks.clearRecordedFailedStatements).not.toHaveBeenCalled()
  })

  it('keeps the server error for recent-auth rejection and skips partial local cleanup', async () => {
    mocks.callableResult.mockRejectedValueOnce({ code: 'functions/failed-precondition' })
    await expect(wipeCloudData('user-4', { deleteAccount: true })).rejects.toEqual({
      code: 'functions/failed-precondition',
    })
    expect(mocks.clearRecordedFailedStatements).not.toHaveBeenCalled()
  })

  it('never calls a production endpoint when only the Auth emulator is configured', async () => {
    vi.stubEnv('VITE_FIREBASE_AUTH_EMULATOR', 'http://127.0.0.1:9099')
    await expect(wipeCloudData('user-5', { deleteAccount: true })).rejects.toThrow('silme servisine ulaşılamadı')
    expect(mocks.callableResult).not.toHaveBeenCalled()
  })
})
