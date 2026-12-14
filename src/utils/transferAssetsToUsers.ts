import { Horizon, Keypair } from '@stellar/stellar-sdk';

import User from '../models/User';
import Order from '../models/Order';
import Token from '../models/Token';
import log from '../configs/logger';
import OrderToken from '../models/OrderToken';
import Transaction from '../models/Transaction';
import TransactionUser from '../models/TransactionUser';
import sendAssetToUser from '../helper/transactions/sendAssetToUser';

export interface ITransactionDetails {
  symbol: string;
  issuer: string;
  amount: string;
  order: string;
}

const transferAssetsToUsers = async (
  server: Horizon.Server,
  senderKeypair: Keypair,
  networkPassphrase: string,
): Promise<void> => {
  const orders = await Order.find({ isTransfer: false, status: 'completed' });

  for (const order of orders) {
    try {
      const receipt = await TransactionUser.exists({ order: order._id });

      if (receipt) {
        await Order.updateOne(
          { _id: order._id, status: 'completed' },
          { $set: { isTransfer: true }, $unset: { payoutXdr: '', payoutHash: '' } },
        );

        continue;
      }

      const tx = await Transaction.findOne({ order: order._id, successful: true, paymentVerified: true });

      if (!tx) {
        log.warn(`Order ${order._id} requires legacy payment and payout reconciliation`);

        continue;
      }

      const orderToken = await OrderToken.findOne({ order: order._id, token: tx.token });
      const token = await Token.findById(tx.token);
      const user = await User.findById(order.user);

      if (!orderToken || !token || !user) {
        log.warn(`Order ${order._id} is missing payout details`);

        continue;
      }

      const transactionDetails: ITransactionDetails = {
        symbol: token.symbol,
        issuer: token.address,
        amount: orderToken.initialAmount,
        order: order._id.toString(),
      };

      const payout = await sendAssetToUser(server, transactionDetails, user.address, senderKeypair, networkPassphrase, order);

      if (!payout) {
        continue;
      }

      await TransactionUser.updateOne(
        { hash: payout.hash },
        { $setOnInsert: { ...payout, order: order._id, token: token._id } },
        { upsert: true },
      );

      await Order.updateOne(
        { _id: order._id, payoutHash: payout.hash, isTransfer: false },
        { $set: { isTransfer: true }, $unset: { payoutXdr: '', payoutHash: '' } },
      );

      log.info(`Confirmed payout ${payout.hash} for order ${order._id}`);
    } catch (error) {
      const resultCodes = error.response?.data?.extras?.result_codes ?? error.response?.extras?.result_codes;

      log.error({ order: order._id, resultCodes }, `Payout failed: ${error.message}`);
    }
  }
};

export default transferAssetsToUsers;
