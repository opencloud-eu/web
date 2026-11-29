import type { Resource } from '@opencloud-eu/web-client'
import { type TransferData, TransferType } from './types'

/** the transfers that succeeded, given the resources the paste worker reports as transferred */
export function getSucceededTransfers(
  transferData: TransferData[],
  successful: Resource[]
): TransferData[] {
  // moved resources keep their id, the worker drops the ids of copies, so match those by path
  const movedIds = new Set(successful.map(({ id }) => id).filter(Boolean))
  const targetPaths = new Set(successful.map(({ path }) => path))
  return transferData.filter(({ resource, path, transferType }) => {
    if (transferType === TransferType.MOVE) {
      return movedIds.has(resource.id)
    }
    return targetPaths.has(path)
  })
}
