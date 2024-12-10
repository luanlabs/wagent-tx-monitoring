import { Memo, Asset, Horizon, Keypair } from '@stellar/stellar-sdk';

import envs from '../../configs/envs';
import log from '../../configs/logger';
import buildTransaction from './buildTransaction';
import { ITransactionDetails } from '../../utils/transferAssetsToUsers';

const sendAssetToUser = async (
  server: Horizon.Server,
  tx: ITransactionDetails,
  address: string,
) => {
  const { MASTER_SECRET_KEY } = envs();

  const amount = tx.amount;
  const assetCode = tx.symbol;
  const assetIssuer = tx.issuer;
  const memo = Memo.text(tx.order);

  const senderKeypair = Keypair.fromSecret(MASTER_SECRET_KEY);
  const senderAccount = await server.loadAccount(senderKeypair.publicKey());

  let asset = Asset.native();

  if (assetCode !== 'xlm') {
    asset = new Asset(assetCode.toUpperCase(), assetIssuer.toUpperCase());
  }

  try {
    const resultTransaction = await buildTransaction(
      memo,
      asset,
      amount,
      server,
      address,
      senderAccount,
      senderKeypair,
    );

    log.info(`Transfer succesfuled to: ${address}, token: ${asset.getCode()}, amount: ${amount}`);

    return resultTransaction.hash();
  } catch (error) {
    log.error(`Transfer failed, ${error.response?.data || error.message}`);

    if (error.response?.data?.extras?.result_codes == 'op_no_trust') {
      log.info(`if the problem is with op_no_trust, then use claimable`);
    }

    return undefined;
  }
};

export default sendAssetToUser;
