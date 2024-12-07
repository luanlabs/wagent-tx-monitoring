import log from '../configs/logger';
import Order from '../models/Order';
import Token from '../models/Token';
import OrderToken from '../models/OrderToken';
import Transaction from '../models/Transaction';
import ConfirmedTransaction from '../models/ConfirmedTransaction';

interface IFilter {
  symbol:
    | {
        $regex: RegExp;
      }
    | string;
  address?: {
    $regex: RegExp;
  };
}

interface IAsset {
  code: string;
  issuer?: string;
}

export interface ITransactionData {
  transaction_successful: boolean;
  transaction_hash: string;
  created_at: number;
  source_account: string;
  asset: IAsset;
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

    const filter: IFilter = {
      symbol: 'xlm',
    };

    if (data.asset.code !== 'native') {
      filter.symbol = { $regex: new RegExp(data.asset.code, 'i') };
      filter.address = { $regex: new RegExp(data.asset.issuer!, 'i') };
    }

    console.log(data.asset);

    const token = await Token.findOne(filter);

    if (!token) {
      log.info(`conflict token transaction with  token order: ${order._id}`);
      return;
    }

    const orderToken = await OrderToken.findOne({ order: order._id, token: token._id });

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

    const newConfirmedTransaction = new ConfirmedTransaction({
      tx: tx._id,
      order: order._id,
      isTransfer: false,
    });

    await newConfirmedTransaction.save();
  } catch (e) {
    log.error(
      `Cant update order and create transaction or create confirmedTransaction, Error: ${e.message}`,
    );
  }
};

export default createTransaction;
