import { Horizon } from '@stellar/stellar-sdk';

import User from '../models/User';
import envs from '../configs/envs';
import Order from '../models/Order';
import log from '../configs/logger';
import Transaction from '../models/Transaction';
import sendAssetToUser from '../transactions/sendAssetToUser';
import ConfirmedTransaction from '../models/ConfirmedTransaction';

const transferAssetsToUsers = async () => {
  try {
    const transactions = await ConfirmedTransaction.find({ isTransfer: false });

    const { RPC_URL } = envs();

    const server = new Horizon.Server(RPC_URL);
    const fee = await server.fetchBaseFee();

    for (const transaction of transactions) {
      const tx = await Transaction.findById(transaction.tx);
      const order = await Order.findById(transaction.order).populate('user').exec();

      if (!tx || !order) {
        log.info(`Transaction: ${transaction.tx}, Order: ${transaction.order} - not found`);

        continue;
      }

      const user = await User.findById(order.user);

      if (!user) {
        log.info(`User ${order.user} not found`);

        continue;
      }

      const isSend = await sendAssetToUser(server, fee, tx, order, user.address);

      if (isSend) {
        transaction.isTransfer = true;
        transaction.save();
      }
    }
  } catch (error) {
    log.error(error.message);
  }
};

export default transferAssetsToUsers;
