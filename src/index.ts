import db from './configs/db';
import envs from './configs/envs';
import { TOW_SECENDS_INTERVAL } from './constants/times';
import getTransactionsWithMemo from './transactions/getTransactionsWithMemo';
import createTransaction from './utils/createTransaction';
import getPendingOrder from './utils/getPendingOrders';

const { PAYMENT_ADDRESS, DB_URI, DB_NAME } = envs();

db(DB_URI, DB_NAME);

setInterval(async () => {
  const memos = await getPendingOrder();
  getTransactionsWithMemo(PAYMENT_ADDRESS, memos, createTransaction);
}, TOW_SECENDS_INTERVAL);
