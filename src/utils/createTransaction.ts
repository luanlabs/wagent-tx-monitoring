import log from '../configs/logger';
import Order from '../models/Order';
import OrdersToken from '../models/OrdersToken';
import Token from '../models/Token';
import Transaction from '../models/Transaction';

export interface ITransactionData {
  transaction_successful: boolean;
  transaction_hash: string;
  created_at: number;
  source_account: string;
  asset_type: string;
  amount: string;
  memo: string;
}

const createTransaction = async (data: ITransactionData) => {
  try {
    const order = await Order.findOne({ memo: data.memo });
    if (!order) {
      return;
    }

    if (order.status !== 'pending') {
      return;
    }

    let symbol = data.asset_type;

    if (data.asset_type === 'native') {
      symbol = 'xlm';
    }

    // TODO: find with address
    const token = await Token.findOne({ symbol });

    if (!token) {
      log.info(`conflict token transaction with  token order: ${order._id}`);
      return;
    }

    const orderToken = await OrdersToken.findOne({ order: order._id, token: token._id });

    if (!orderToken) {
      return;
    }

    if (Number(data.amount) < Number(orderToken.amount)) {
      return log.info(`conflict amount with order: ${order._id}`);
    }

    const txExist = await Transaction.findOne({ hash: data.transaction_hash });

    if (txExist) {
      log.info(`transaction exist, hash: ${data.transaction_hash}`);
      return;
    }

    const tx = new Transaction({
      hash: data.transaction_hash,
      successful: data.transaction_successful,
      method: 'single',
      amount: data.amount,
      submittedAt: data.created_at,
      payerAddress: data.source_account,
      order: order._id,
      token: token._id,
    });

    await tx.save();

    order.status = 'completed';

    await order.save();

    log.info(`Created transaction ${data.transaction_hash}`);
  } catch (e) {
    log.error(`Cant update order and create transaction, Error: ${e.message}`);
  }
};

export default createTransaction;
