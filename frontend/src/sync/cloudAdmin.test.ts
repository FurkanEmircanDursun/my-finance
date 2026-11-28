import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  callableResult: vi.fn(),
  getFunctions: vi.fn(() => ({ region: 'europe-west1' })),
  getDocsFromServer: vi.fn(),
  deleteDoc: vi.fn(),
  batchDelete: vi.fn(),
  batchCommit: vi.fn(),
  clearRecordedFailedStatements: vi.fn(),
  deleteAllRecordedFailedStatements: vi.fn(),
  ensureAppCheckReady: vi.fn(),
}))

vi.mock('firebase/functions', () => ({
  getFunctions: mocks.getFunctions,
  httpsCallable: (_fns: unknown, name: string) => (payload: unknown) => mocks.callableResult(name, payload),
}))
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...segments: string[]) => segments.join('/'),
  doc: (_db: unknown, ...segments: string[]) => segments.join('/'),
  getDocsFromServer: mocks.getDocsFromServer,
  deleteDoc: mocks.deleteDoc,
  writeBatch: () => ({ delete: mocks.batchDelete, commit: mocks.batchCommit }),
}))
vi.mock('../firebase/available', () => ({ storageAvailable: true }))
vi.mock('../firebase/config', () => ({
  getFirebaseApp: () => ({ name: '[DEFAULT]' }),
  ensureAppCheckReady: mocks.ensureAppCheckReady,
}))
vi.mock('../firebase/db', () => ({ getFirebaseDb: () => ({ id: 'db' }) }))
vi.mock('../firebase/failedStatements', () => ({
  clearRecordedFailedStatements: mocks.clearRecordedFailedStatements,
  deleteAllRecordedFailedStatements: mocks.deleteAllRecordedFailedStatements,
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.ensureAppCheckReady.mockResolvedValue(undefined)
  mocks.getDocsFromServer.mockResolvedValue({ docs: [] })
  mocks.deleteDoc.mockResolvedValue(undefined)
  mocks.batchCommit.mockResolvedValue(undefined)
  mocks.deleteAllRecordedFailedStatements.mockResolvedValue(undefined)
})

describe('atomic cloud data & account erasure (cloudAdmin)', () => {
  it('uses the europe-west1 deleteUserAccount Callable Function and skips redundant client deletes', async () => {
    mocks.callableResult.mockResolvedValueOnce({ data: { ok: true, authDeleted: true } })
    const { wipeCloudData } = await import('./cloudAdmin')
    const result = await wipeCloudData('user-1', { deleteAccount: true })

    expect(mocks.getFunctions).toHaveBeenCalledWith({ name: '[DEFAULT]' }, 'europe-west1')
    expect(mocks.callableResult).toHaveBeenCalledWith('deleteUserAccount', {})
    expect(result).toEqual({ authDeleted: true, atomicServerCleanup: true })
    expect(mocks.clearRecordedFailedStatements).toHaveBeenCalledWith('user-1')
    expect(mocks.getDocsFromServer).not.toHaveBeenCalled()
  })

  it('uses wipeUserCloudData when only erasing cloud data without deleting Auth', async () => {
    mocks.callableResult.mockResolvedValueOnce({ data: { ok: true, authDeleted: false } })
    const { wipeCloudData } = await import('./cloudAdmin')
    const result = await wipeCloudData('user-2', { deleteAccount: false })

    expect(mocks.callableResult).toHaveBeenCalledWith('wipeUserCloudData', {})
    expect(result).toEqual({ authDeleted: false, atomicServerCleanup: true })
  })

  it('falls back cleanly to client-side Firestore and Storage deletion when Callable Function is not yet deployed', async () => {
    mocks.callableResult.mockRejectedValueOnce({ code: 'functions/not-found' })
    mocks.getDocsFromServer.mockResolvedValue({ docs: [{ ref: 'doc-ref-1' }] })
    const { wipeCloudData } = await import('./cloudAdmin')
    const result = await wipeCloudData('user-3', { deleteAccount: true })

    expect(result).toEqual({ authDeleted: false, atomicServerCleanup: false })
    expect(mocks.getDocsFromServer).toHaveBeenCalledTimes(4)
    expect(mocks.batchDelete).toHaveBeenCalledTimes(4)
    expect(mocks.batchCommit).toHaveBeenCalledTimes(4)
    expect(mocks.deleteDoc).toHaveBeenCalledTimes(4)
    expect(mocks.deleteAllRecordedFailedStatements).toHaveBeenCalledWith('user-3')
  })

  it('propagates real server errors (e.g. failed-precondition / recent login required) instead of silently falling back', async () => {
    mocks.callableResult.mockRejectedValueOnce({ code: 'functions/failed-precondition' })
    const { wipeCloudData } = await import('./cloudAdmin')
    await expect(wipeCloudData('user-4', { deleteAccount: true })).rejects.toEqual({
      code: 'functions/failed-precondition',
    })
    expect(mocks.getDocsFromServer).not.toHaveBeenCalled()
  })
})
