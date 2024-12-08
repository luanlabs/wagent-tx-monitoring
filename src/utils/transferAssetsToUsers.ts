import { Horizon } from '@stellar/stellar-sdk';

import User from '../models/User';
import envs from '../configs/envs';
import Order from '../models/Order';
import log from '../configs/logger';
import Transaction from '../models/Transaction';
import sendAssetToUser from '../transactions/sendAssetToUser';
import OrderToken from '../models/OrderToken';
import Token from '../models/Token';

export interface ITransactionDetails {
  symbol: string;
  issuer: string;
  amount: string;
  order: string;
}

const transferAssetsToUsers = async () => {
  try {
    const orders = await Order.find({ isTransfer: false, status: 'completed' });

    const { RPC_URL } = envs();

    const server = new Horizon.Server(RPC_URL);
    const fee = await server.fetchBaseFee();

    for (const order of orders) {
      const tx = await Transaction.findOne({ order: order._id });

      const orderToken = await OrderToken.findOne({ order: order._id, token: tx?.token });

      const token = await Token.findById(orderToken?.token);

      const user = await User.findById(order.user);

      if (!user) {
        log.info(`User ${order.user} not found`);

        continue;
      }

      const transactionDetails: ITransactionDetails = {
        symbol: token!.symbol,
        issuer: token!.address,
        amount: orderToken!.initialAmount,
        order: order._id.toString(),
      };

      const isSend = await sendAssetToUser(server, fee, transactionDetails, user.address);

      if (isSend) {
        order.isTransfer = true;
        order.save();
      }
    }
  } catch (error) {
    log.error(error.message);
  }
};

export default transferAssetsToUsers;
