import BigNumber from 'bignumber.js';

import { PERCENTAGE_PAYMENT } from '../constants/limits';

const calculateAmountToTransfer = (amount: string) => {
  const deduction = new BigNumber(amount).multipliedBy(PERCENTAGE_PAYMENT).dividedBy(100);

  return new BigNumber(amount).minus(deduction).toFixed(7);
};

export default calculateAmountToTransfer;
