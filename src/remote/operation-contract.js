// 操作契約（OperationContract）: §16.11。実装は OperableBase（identity-contract.js）。
export const OperationContract = Object.freeze({
  name: 'OperationContract',
  operations: ['listOperations', 'invokeOperation'],
});
