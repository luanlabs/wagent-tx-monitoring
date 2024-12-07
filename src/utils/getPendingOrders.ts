import Order from '../models/Order';
import { DELAY_PAYMENT_INTERVAL } from '../constants/times';

const getPendingOrder = async () => {
  const currentTime = Date.now();

  const orders = await Order.find({
    $and: [
      {
        status: { $in: ['pending', 'expired'] },
      },
      {
        $expr: {
          $lte: [currentTime, { $add: ['$expiredTimestamp', DELAY_PAYMENT_INTERVAL] }],
        },
      },
    ],
  });

  const pendingOrdersMemo = orders.map((order) => order.memo);

  return pendingOrdersMemo;
};

export default getPendingOrder;
