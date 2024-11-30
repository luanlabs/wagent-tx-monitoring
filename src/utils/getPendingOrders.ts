import Order from '../models/Order';

const getPendingOrder = async () => {
  const orders = await Order.find({ status: 'pending' });

  const pendingOrdersMemo = orders.map((order) => order.memo);

  return pendingOrdersMemo;
};

export default getPendingOrder;
