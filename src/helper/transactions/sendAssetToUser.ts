import { Asset, Horizon, Keypair, Memo, NotFoundError, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';

import buildTransaction from './buildTransaction';
import Order, { IOrder } from '../../models/Order';
import { ITransactionDetails } from '../../utils/transferAssetsToUsers';

const sendAssetToUser = async (
  server: Horizon.Server,
  tx: ITransactionDetails,
  address: string,
  senderKeypair: Keypair,
  networkPassphrase: string,
  payout: Pick<IOrder, 'payoutXdr' | 'payoutHash'>,
): Promise<{ hash: string; amount: string; submittedAt: number } | undefined> => {
  let { payoutXdr, payoutHash } = payout;

  if (!payoutXdr && !payoutHash) {
    const isNative = tx.symbol === 'xlm' || (tx.symbol.toLowerCase() === 'xlm' && tx.issuer.toLowerCase() === 'native');
    const asset = isNative ? Asset.native() : new Asset(tx.symbol.toUpperCase(), tx.issuer.toUpperCase());
    const senderAccount = await server.loadAccount(senderKeypair.publicKey());

    const transaction = await buildTransaction(
      Memo.text(tx.order),
      asset,
      tx.amount,
      server,
      address,
      senderAccount,
      senderKeypair,
      networkPassphrase,
    );

    payoutXdr = transaction.toXDR();
    payoutHash = transaction.hash().toString('hex');

    // The signed envelope must survive a crash or an ambiguous submission response.
    const reservation = await Order.updateOne(
      { _id: tx.order, status: 'completed', isTransfer: false, payoutXdr: { $exists: false }, payoutHash: { $exists: false } },
      { $set: { payoutXdr, payoutHash } },
    );

    if (!reservation.modifiedCount) {
      return;
    }
  }

  if (!payoutXdr || !payoutHash) {
    throw new Error('Incomplete payout reservation');
  }

  const transaction = TransactionBuilder.fromXDR(payoutXdr, networkPassphrase);

  if (!(transaction instanceof Transaction) || transaction.hash().toString('hex') !== payoutHash) {
    throw new Error('Payout reservation does not match the configured network');
  }

  const operation = transaction.operations[0];

  if (transaction.operations.length !== 1 || operation?.type !== 'payment') {
    throw new Error('Payout reservation does not contain exactly one payment');
  }

  try {
    const result = await server.transactions().transaction(payoutHash).call();

    if (result.successful) {
      return { hash: payoutHash, amount: operation.amount, submittedAt: Date.parse(result.created_at) };
    }

    await Order.updateOne(
      { _id: tx.order, payoutHash, isTransfer: false },
      { $unset: { payoutXdr: '', payoutHash: '' } },
    );

    return;
  } catch (error) {
    if (!(error instanceof NotFoundError)) {
      throw error;
    }
  }

  if (!transaction.timeBounds || Number(transaction.timeBounds.maxTime) <= Date.now() / 1000) {
    throw new Error(`Expired payout ${payoutHash} has no final result; reconcile before retrying`);
  }

  const result = await server.submitTransaction(transaction);

  if (!result.successful || result.hash !== payoutHash) {
    throw new Error('Payout submission has no confirmed matching result');
  }

  return { hash: payoutHash, amount: operation.amount, submittedAt: Date.now() };
};

export default sendAssetToUser;
