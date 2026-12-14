import BigNumber from 'bignumber.js';
import { StrKey } from '@stellar/stellar-sdk';

import log from '../configs/logger';
import Order from '../models/Order';
import Token from '../models/Token';
import OrderToken from '../models/OrderToken';
import Transaction from '../models/Transaction';

export interface ITransactionData {
  transaction_successful: boolean;
  transaction_hash: string;
  created_at: number;
  source_account: string;
  asset: { code: string; issuer?: string };
  amount: string;
  memo: string;
}

const createTransaction = async (data: ITransactionData): Promise<void> => {
  if (!data.transaction_successful || !Number.isFinite(data.created_at)) {
    return;
  }

  const order = await Order.findOne({ memo: data.memo, status: { $in: ['pending', 'expired'] } });

  if (
    !order ||
    data.created_at < Math.floor((order.createdAt?.getTime() ?? 0) / 1000) * 1000
  ) {
    return;
  }

  const { code, issuer } = data.asset;

  if (
    code !== 'native' &&
    (!/^[A-Z0-9]{1,12}$/.test(code) || !issuer || !StrKey.isValidEd25519PublicKey(issuer))
  ) {
    return;
  }

  const token = await Token.findOne(
    code === 'native'
      ? { $or: [{ symbol: 'xlm' }, { symbol: /^xlm$/i, address: /^native$/i }] }
      : { symbol: { $regex: `^${code}$`, $options: 'i', $ne: 'xlm' }, address: new RegExp(`^${issuer}$`, 'i') },
  );

  if (!token) {
    return;
  }

  const orderToken = await OrderToken.findOne({ order: order._id, token: token._id });

  if (!orderToken) {
    return;
  }

  const amount = new BigNumber(data.amount);
  const expectedAmount = new BigNumber(orderToken.amount);

  if (
    !amount.isFinite() ||
    !expectedAmount.isFinite() ||
    !expectedAmount.isGreaterThan(0) ||
    amount.isLessThan(expectedAmount)
  ) {
    log.info(`Payment amount does not match order: ${order._id}`);

    return;
  }

  if (data.created_at > order.expiredTimestamp) {
    log.warn(`Late payment ${data.transaction_hash} for order ${order._id}; no payout or refund sent`);

    return;
  }

  const tx = await Transaction.findOneAndUpdate(
    { hash: data.transaction_hash },
    {
      $setOnInsert: {
        hash: data.transaction_hash,
        successful: true,
        paymentVerified: true,
        method: 'single',
        amount: data.amount,
        submittedAt: data.created_at,
        payerAddress: data.source_account,
        order: order._id,
        token: token._id,
      },
    },
    { upsert: true, new: true },
  );

  if (
    !tx.successful ||
    tx.order.toString() !== order._id.toString() ||
    tx.token.toString() !== token._id.toString() ||
    tx.submittedAt !== data.created_at ||
    !amount.isEqualTo(tx.amount) ||
    tx.payerAddress !== data.source_account
  ) {
    return;
  }

  if (!tx.paymentVerified) {
    await Transaction.updateOne({ _id: tx._id }, { $set: { paymentVerified: true } });
  }

  await Order.updateOne(
    { _id: order._id, status: { $in: ['pending', 'expired'] } },
    { $set: { status: 'completed' } },
  );

  log.info(`Verified transaction ${data.transaction_hash}`);
};

export default createTransaction;
