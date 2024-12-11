import enforceEnv from 'envil';

const envs = () => {
  const envVariables = [
    'DB_NAME',
    'DB_URI',
    'RPC_URL',
    'MASTER_SECRET_KEY',
    'NODE_ENV',
    'LOG_FILE_PATH',
  ];

  return enforceEnv(envVariables, { returnValues: true });
};
export default envs;
