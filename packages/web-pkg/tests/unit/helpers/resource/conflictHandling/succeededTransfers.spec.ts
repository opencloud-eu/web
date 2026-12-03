import type { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  getSucceededTransfers,
  TransferData,
  TransferType
} from '../../../../../src/helpers/resource'

const space = { id: 'space-1' } as SpaceResource

function transfer(name: string, transferType: TransferType): TransferData {
  return {
    resource: { id: `id-${name}`, name, path: `/A/${name}` } as Resource,
    sourceSpace: space,
    targetSpace: space,
    targetFolder: { path: '/B' } as Resource,
    path: `/B/${name}`,
    overwrite: true,
    transferType
  }
}

describe('getSucceededTransfers', () => {
  it('matches moves by the id the moved resources keep', () => {
    const transferData = [transfer('F', TransferType.MOVE), transfer('G', TransferType.MOVE)]
    const successful = [{ id: 'id-G', path: '/B/G' } as Resource]

    expect(getSucceededTransfers(transferData, successful)).toEqual([transferData[1]])
  })
  it('matches copies by their target path, they get new ids', () => {
    const transferData = [transfer('F', TransferType.COPY), transfer('G', TransferType.COPY)]
    const successful = [{ id: 'new', path: '/B/F' } as Resource]

    expect(getSucceededTransfers(transferData, successful)).toEqual([transferData[0]])
  })
})
