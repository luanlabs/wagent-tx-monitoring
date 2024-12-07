import enforceEnv from 'envil';

const envs = () => {
  const envVariables = [
    'DB_NAME',
    'DB_URI',
    'PAYMENT_ADDRESS',
    'RPC_URL',
    'SECRET_KEY_PAYMENT',
    'NODE_ENV',
  ];

  return enforceEnv(envVariables, { returnValues: true });
};
export default envs;
