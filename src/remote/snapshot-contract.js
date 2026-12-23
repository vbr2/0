export const SNAPSHOT_CONTRACT = 'SnapshotContract';

export function assertSnapshotContract(instance) {
  if (typeof instance?.getSnapshot !== 'function') {
    throw new TypeError('Missing SnapshotContract method: getSnapshot');
  }
}
