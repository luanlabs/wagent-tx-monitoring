import Order, { IOrder } from '../models/Order';

const getPendingOrder = async (): Promise<Pick<IOrder, 'createdAt'> | null> => {
  return Order.findOne({
    status: { $in: ['pending', 'expired'] },
  }).sort({ createdAt: 1 }).select('createdAt').lean();
};

export default getPendingOrder;
