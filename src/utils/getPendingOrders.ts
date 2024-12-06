import Order from '../models/Order';
import { THREE_MINUTES_INTERVAL } from '../constants/times';

const getPendingOrder = async () => {
  const currentTime = Date.now();

  const orders = await Order.find({
    $and: [
      {
        status: { $in: ['pending', 'expired'] },
      },
      {
        $expr: {
          $lte: [currentTime, { $add: ['$expiredTimestamp', THREE_MINUTES_INTERVAL] }],
        },
      },
    ],
  });

  const pendingOrdersMemo = orders.map((order) => order.memo);

  return pendingOrdersMemo;
};

export default getPendingOrder;
