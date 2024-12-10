import { Schema, model } from 'mongoose';

export interface ITransactionUser {
  hash: string;
  submittedAt: number;
  amount: string;
  order: Schema.Types.ObjectId;
  token: Schema.Types.ObjectId;
}

const TransactionUser = new Schema<ITransactionUser>(
  {
    hash: { type: String, required: true, unique: true },
    submittedAt: { type: Number, required: true },
    amount: { type: String, required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    token: { type: Schema.Types.ObjectId, ref: 'Token', required: true },
  },
  {
    timestamps: true,
  },
);

export default model<ITransactionUser>('TransactionUser', TransactionUser);
