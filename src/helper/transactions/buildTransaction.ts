import {
  Account,
  Asset,
  Horizon,
  Keypair,
  Memo,
  Operation,
  Transaction,
  TransactionBuilder,
} from '@stellar/stellar-sdk';

const buildTransaction = async (
  memo: Memo,
  asset: Asset,
  amount: string,
  server: Horizon.Server,
  address: string,
  senderAccount: Account,
  senderKeypair: Keypair,
  networkPassphrase: string,
): Promise<Transaction> => {
  const fee = await server.fetchBaseFee();

  const transaction = new TransactionBuilder(senderAccount, {
    fee: fee.toString(),
    networkPassphrase,
  })
    .addOperation(
      Operation.payment({
        destination: address,
        asset: asset,
        amount: amount,
      }),
    )
    .addMemo(memo)
    .setTimeout(30)
    .build();

  transaction.sign(senderKeypair);

  return transaction;
};

export default buildTransaction;
