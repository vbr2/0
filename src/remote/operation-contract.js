export const OPERATION_CONTRACT = 'OperationContract';

export function assertOperationContract(instance) {
  if (typeof instance?.listOperations !== 'function' || typeof instance?.invokeOperation !== 'function') {
    throw new TypeError('Missing OperationContract methods');
  }
}
