import { connection } from 'mongoose';
import { Keypair, Horizon } from '@stellar/stellar-sdk';

import { MAX_LIMIT_TRANSACTION } from '../../constants/limits';
import { ITransactionData } from '../../utils/createTransaction';
import getPendingOrder from '../../utils/getPendingOrders';

const getTransactionsWithMemo = async (
  server: Horizon.Server,
  accountKeypair: Keypair,
  network: string,
  cb: (data: ITransactionData) => Promise<void>,
): Promise<void> => {
  const account = accountKeypair.publicKey();
  const cursorId = `${network}:${account}`;
  const cursors = connection.collection<{ _id: string; cursor: string }>('paymentcursors');
  const snapshotSecond = Math.floor(Date.now() / 1000) * 1000;
  const checkpoint = await cursors.findOne({ _id: cursorId });
  let nextCursor = checkpoint?.cursor;
  let oldestOrder = 0;

  if (!checkpoint) {
    const order = await getPendingOrder();

    if (!order) {
      return;
    }

    oldestOrder = Math.floor((order.createdAt?.getTime() ?? 0) / 1000) * 1000;
  }

  const payments = server
    .payments()
    .forAccount(account)
    .join('transactions')
    .limit(MAX_LIMIT_TRANSACTION);

  let page = await (
    checkpoint ? payments.cursor(checkpoint.cursor).order('asc') : payments.order('desc')
  ).call();

  scan: while (page.records.length) {
    for (const operation of page.records) {
      const createdAt = Date.parse(operation.created_at);

      if (!Number.isFinite(createdAt)) {
        throw new Error('Horizon returned a payment without a valid closing time');
      }

      if (createdAt < oldestOrder || (checkpoint && createdAt >= snapshotSecond)) {
        break scan;
      }

      if (createdAt >= snapshotSecond) {
        continue;
      }

      if (checkpoint || !nextCursor) {
        nextCursor = operation.paging_token;
      }

      if (
        operation.type !== 'payment' ||
        !operation.transaction_successful ||
        operation.to !== account ||
        operation.from === account
      ) {
        continue;
      }

      const transaction = await operation.transaction();

      if (
        !transaction.successful ||
        (transaction.memo_type !== 'text' && transaction.memo_type !== 'id') ||
        !transaction.memo
      ) {
        continue;
      }

      await cb({
        transaction_successful: true,
        transaction_hash: operation.transaction_hash,
        created_at: createdAt,
        source_account: operation.from,
        amount: operation.amount,
        memo: transaction.memo,
        asset: {
          code: operation.asset_type === 'native' ? 'native' : operation.asset_code ?? '',
          issuer: operation.asset_issuer,
        },
      });
    }

    page = await page.next();
  }

  if (nextCursor && nextCursor !== checkpoint?.cursor) {
    await cursors.updateOne({ _id: cursorId }, { $set: { cursor: nextCursor } }, { upsert: true });
  }
};

export default getTransactionsWithMemo;
