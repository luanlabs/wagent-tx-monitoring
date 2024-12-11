import {
  Account,
  Asset,
  Horizon,
  Keypair,
  Memo,
  Networks,
  Operation,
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
) => {
  const fee = await server.fetchBaseFee();

  const transaction = new TransactionBuilder(senderAccount, {
    fee: fee.toString(),
    networkPassphrase: Networks.TESTNET,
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

  await server.submitTransaction(transaction);

  return transaction;
};

export default buildTransaction;
